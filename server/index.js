// Maruthi Motors backend: one Node process that
//   - serves the built website (../dist)
//   - exposes the JSON API under /api (login, users, jobs, inventory, expenses, settings, enquiries, backup)
// Data lives in SQLite (server/data/maruthi.db). Needs Node 22.5+ (built-in node:sqlite), no other packages.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { DB_PATH, db, legacy, transaction } from './db.js'
import { COLLECTIONS, PERMS, backfillDocNumbers, clearAll, createUser, ensureBankDefault, getCounters, getDoc, getShop, importLegacy, listAll, permsOf, putShop, raiseCounters, remove, setPerms, takeCounters, upsert } from './repo.js'
import { backupPath, createBackup, deleteBackup, isBackupName, listBackups, startAutoBackup } from './backup.js'
import { can, checkPassword, createSession, destroySession, destroyUserSessions, hashPassword, publicUser, userFromToken, withPerms } from './auth.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(here, '../dist')
const PORT = Number(process.env.PORT || 8787)
const COOKIE = 'mm_sid'

// ---------- first start: move old data over, then make sure the two super admins exist ----------
if (legacy) {
  transaction(() => importLegacy(legacy))
  console.log(`Moved the earlier database into the new normalized tables (${legacy.jobs.length} jobs, ${legacy.users.length} users).`)
}
ensureBankDefault() // City Union Bank account printed on invoices (editable in Settings)
transaction(() => backfillDocNumbers()) // slip and pre-invoice numbers for jobs made before they had their own
const DEFAULT_PW = process.env.ADMIN_PASSWORD || 'Maruthi@123'
if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0) {
  const now = new Date().toISOString()
  createUser({ id: 'super1', username: 'admin1', name: 'Super Admin 1', role: 'super', pw: hashPassword(DEFAULT_PW), created_at: now })
  createUser({ id: 'super2', username: 'admin2', name: 'Super Admin 2', role: 'super', pw: hashPassword(DEFAULT_PW), created_at: now })
  console.log('Created super admins admin1 and admin2.' + (process.env.ADMIN_PASSWORD ? '' : ` Default password is "${DEFAULT_PW}" – change it after the first login.`))
}

// ---------- permissions per collection ----------
const READ = {
  jobs: ['dashboard', 'customers', 'jobs', 'slips', 'estimates', 'jobcards', 'proforma', 'invoices', 'payments', 'reports'],
  items: ['inventory', 'invoices', 'proforma', 'estimates', 'jobcards', 'slips', 'reports'],
  purchases: ['inventory', 'invoices', 'proforma', 'reports'],
  expenses: ['expenses', 'reports'],
}
const WRITE = {
  jobs: ['customers', 'jobs', 'slips', 'estimates', 'jobcards', 'proforma', 'invoices', 'payments'],
  items: ['inventory'], purchases: ['inventory'], expenses: ['expenses'],
}

// ---------- small helpers ----------
class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code } }
const bad = (msg, code = 400) => { throw new HttpError(code, msg) }
const send = (res, code, body, headers = {}) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers })
  res.end(JSON.stringify(body))
}
const cookies = (req) => Object.fromEntries(String(req.headers.cookie || '').split(';').map((p) => p.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]))
const readBody = (req, limit = 1_000_000) => new Promise((ok, fail) => {
  let size = 0; const chunks = []
  req.on('data', (c) => { size += c.length; if (size > limit) { fail(new HttpError(413, 'Request too big')); req.destroy() } else chunks.push(c) })
  req.on('end', () => { try { ok(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}) } catch { fail(new HttpError(400, 'Bad JSON')) } })
  req.on('error', fail)
})
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n)
const idOk = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)
const secure = (req) => process.env.COOKIE_SECURE === 'true' || req.headers['x-forwarded-proto'] === 'https'
const setCookie = (req, token, maxAge) => `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure(req) ? '; Secure' : ''}`

const attempts = new Map() // login throttle: 8 tries / 10 min per address+username
const throttled = (key) => {
  const now = Date.now()
  const list = (attempts.get(key) || []).filter((t) => now - t < 600000)
  attempts.set(key, list)
  return list.length >= 8
}
const failed = (key) => attempts.set(key, [...(attempts.get(key) || []), Date.now()])
const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()

// ---------- API ----------
async function api(req, res, url) {
  const m = req.method
  const p = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean)
  const authed = () => {
    const u = userFromToken(cookies(req)[COOKIE])
    if (!u) bad('Please log in', 401)
    return u
  }
  const mutating = m !== 'GET' && m !== 'HEAD' && m !== 'OPTIONS'
  if (mutating) { // block other websites from posting with a visitor's cookie
    const origin = req.headers.origin
    if (origin) { try { if (new URL(origin).host !== (req.headers['x-forwarded-host'] || req.headers.host)) bad('Blocked', 403) } catch { bad('Blocked', 403) } }
  }

  // --- public ---
  if (p[0] === 'health') return send(res, 200, { ok: true })
  if (p[0] === 'login' && m === 'POST') {
    const b = await readBody(req)
    const username = clean(b.username, 60)
    const key = ipOf(req) + '|' + username.toLowerCase()
    if (throttled(key)) bad('Too many attempts. Try again in a few minutes.', 429)
    const u = db.prepare('SELECT * FROM users WHERE username = ?').get(username)
    if (!u || !checkPassword(String(b.password ?? ''), u.pw)) { failed(key); bad('Wrong username or password.', 401) }
    if (!u.active) bad('This account is disabled. Ask a super admin.', 403)
    attempts.delete(key)
    const token = createSession(u.id)
    return send(res, 200, { user: publicUser(withPerms(u)) }, { 'set-cookie': setCookie(req, token, 30 * 86400) })
  }
  if (p[0] === 'logout' && m === 'POST') {
    destroySession(cookies(req)[COOKIE])
    return send(res, 200, { ok: true }, { 'set-cookie': setCookie(req, '', 0) })
  }
  if (p[0] === 'enquiries' && m === 'POST' && !p[1]) { // website contact form
    const ip = ipOf(req)
    if (throttled('enq|' + ip)) bad('Too many enquiries, please call us.', 429)
    failed('enq|' + ip) // counts every try; the limit is checked above
    const b = await readBody(req, 20000)
    const name = clean(b.name, 80), phone = clean(b.phone, 20)
    if (!name || phone.replace(/\D/g, '').length < 10) bad('Name and a 10-digit mobile number are required.')
    db.prepare('INSERT INTO enquiries (id, created_at, name, phone, vehicle, service, message, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(crypto.randomUUID(), new Date().toISOString(), name, phone, clean(b.vehicle, 80), clean(b.service, 60), clean(b.message, 1000), 'New')
    return send(res, 201, { ok: true })
  }

  // --- everything below needs a logged-in user ---
  const me = authed()

  if (p[0] === 'me' && !p[1] && m === 'GET') return send(res, 200, { user: publicUser(me) })
  if (p[0] === 'me' && p[1] === 'password' && m === 'POST') {
    const b = await readBody(req)
    if (!checkPassword(String(b.current ?? ''), me.pw)) bad('Current password is wrong.', 400)
    if (String(b.next ?? '').length < 6) bad('New password must be at least 6 characters.')
    db.prepare('UPDATE users SET pw = ? WHERE id = ?').run(hashPassword(String(b.next)), me.id)
    return send(res, 200, { ok: true })
  }

  // users (list for everyone logged in, changes for super admins only)
  if (p[0] === 'users') {
    if (m === 'GET' && !p[1]) {
      const list = db.prepare('SELECT * FROM users ORDER BY rowid').all()
      return send(res, 200, list.map((u) => (me.role === 'super' ? publicUser(withPerms(u)) : { id: u.id, name: u.name, role: u.role, boss: u.boss_id || '', active: !!u.active })))
    }
    if (me.role !== 'super') bad('Only a super admin can do this.', 403)
    const fields = (b, existing) => {
      const name = clean(b.name, 80), username = clean(b.username, 40).replace(/\s/g, '')
      if (!name || !username) bad('Name and username are required.')
      const boss = clean(b.boss, 64)
      if (boss && !db.prepare("SELECT 1 FROM users WHERE id = ? AND role = 'super'").get(boss)) bad('Reports-to must be a super admin.')
      return { name, username, perms: b.perms || {}, boss: boss || null, active: existing?.role === 'super' ? 1 : b.active === false ? 0 : 1 }
    }
    if (m === 'POST' && !p[1]) {
      const b = await readBody(req)
      const f = fields(b)
      if (String(b.password ?? '').length < 6) bad('Password must be at least 6 characters.')
      if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(f.username)) bad('That username is already used.', 409)
      const id = crypto.randomUUID()
      transaction(() => createUser({ id, username: f.username, name: f.name, role: 'staff', boss: f.boss, active: f.active, perms: f.perms, pw: hashPassword(String(b.password)) }))
      return send(res, 201, publicUser(withPerms(db.prepare('SELECT * FROM users WHERE id = ?').get(id))))
    }
    if (p[1] && (m === 'PUT' || m === 'DELETE')) {
      const u = db.prepare('SELECT * FROM users WHERE id = ?').get(p[1])
      if (!u) bad('User not found', 404)
      if (m === 'DELETE') {
        if (u.role === 'super') bad('Super admins cannot be deleted.', 403)
        db.prepare('DELETE FROM users WHERE id = ?').run(u.id)
        return send(res, 200, { ok: true })
      }
      const b = await readBody(req)
      const f = fields(b, u)
      if (db.prepare('SELECT 1 FROM users WHERE username = ? AND id <> ?').get(f.username, u.id)) bad('That username is already used.', 409)
      transaction(() => {
        db.prepare('UPDATE users SET username = ?, name = ?, boss_id = ?, active = ? WHERE id = ?').run(f.username, f.name, u.role === 'super' ? null : f.boss, f.active, u.id)
        if (u.role !== 'super') setPerms(u.id, f.perms)
      })
      if (b.password) {
        if (String(b.password).length < 6) bad('Password must be at least 6 characters.')
        db.prepare('UPDATE users SET pw = ? WHERE id = ?').run(hashPassword(String(b.password)), u.id)
        destroyUserSessions(u.id)
      }
      if (!f.active) destroyUserSessions(u.id)
      return send(res, 200, publicUser(withPerms(db.prepare('SELECT * FROM users WHERE id = ?').get(u.id))))
    }
  }

  // settings (the shop details + running numbers)
  if (p[0] === 'settings' && !p[1]) {
    if (m === 'GET') return send(res, 200, getShop())
    if (m === 'PUT') {
      const b = await readBody(req)
      if (!b || typeof b !== 'object') bad('Bad settings')
      if (can(me, 'settings')) { transaction(() => putShop(b)); return send(res, 200, { ok: true }) }
      raiseCounters(b.counters) // other staff may only raise the running numbers
      return send(res, 200, { ok: true })
    }
  }
  // take the next document numbers (never gives the same number twice)
  if (p[0] === 'counters' && p[1] === 'take' && m === 'POST') return send(res, 200, transaction(() => takeCounters()))

  // jobs / items / purchases / expenses
  if (p[0] === 'data' && COLLECTIONS[p[1]] && Object.hasOwn(READ, p[1])) {
    const name = p[1]
    if (m === 'GET' && !p[2]) {
      if (!can(me, ...READ[name])) bad('No access', 403)
      return send(res, 200, listAll(name))
    }
    if (m === 'POST' && p[2] === 'sync') {
      if (!can(me, ...WRITE[name])) bad('You do not have access to change this.', 403)
      const b = await readBody(req, 8_000_000)
      const ups = Array.isArray(b.upserts) ? b.upserts : []
      const dels = Array.isArray(b.deletes) ? b.deletes : []
      for (const d of ups) {
        if (!d || typeof d !== 'object' || !idOk(d.id)) bad('Bad record')
        if (JSON.stringify(d).length > 400_000) bad('Record too big', 413)
      }
      if (dels.some((id) => !idOk(id))) bad('Bad id')
      if (name === 'jobs' && !can(me, 'payments')) {
        for (const d of ups) {
          const old = getDoc('jobs', d.id)
          if (JSON.stringify(old?.payments || []) !== JSON.stringify(d.payments || [])) bad('You do not have permission to change payments.', 403)
        }
      }
      transaction(() => { ups.forEach((d) => upsert(name, d)); dels.forEach((id) => remove(name, id)) })
      return send(res, 200, { ok: true })
    }
  }

  // website enquiries
  if (p[0] === 'enquiries') {
    if (!can(me, 'enquiries')) bad('No access', 403)
    const row = (r) => ({ id: r.id, createdAt: r.created_at, name: r.name, phone: r.phone, vehicle: r.vehicle, service: r.service, message: r.message, status: r.status })
    if (m === 'GET' && !p[1]) return send(res, 200, db.prepare('SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 1000').all().map(row))
    if (m === 'PATCH' && idOk(p[1])) {
      const b = await readBody(req, 2000)
      if (['New', 'Called', 'Closed'].includes(b.status)) db.prepare('UPDATE enquiries SET status = ? WHERE id = ?').run(b.status, p[1])
      const r = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(p[1])
      if (!r) bad('Not found', 404)
      return send(res, 200, row(r))
    }
    if (m === 'DELETE' && idOk(p[1])) { db.prepare('DELETE FROM enquiries WHERE id = ?').run(p[1]); return send(res, 200, { ok: true }) }
  }

  // database backups (super admins): list, make one now, download, delete
  if (p[0] === 'backups') {
    if (me.role !== 'super') bad('Only a super admin can do this.', 403)
    if (m === 'GET' && !p[1]) return send(res, 200, listBackups())
    if (m === 'POST' && !p[1]) return send(res, 201, await createBackup('manual'))
    if (p[1] && !isBackupName(p[1])) bad('Not found', 404)
    if (m === 'GET' && p[1]) {
      const file = backupPath(p[1])
      if (!fs.existsSync(file)) bad('Not found', 404)
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': fs.statSync(file).size, 'content-disposition': `attachment; filename="${p[1]}"`, 'cache-control': 'no-store' })
      return fs.createReadStream(file).pipe(res)
    }
    if (m === 'DELETE' && p[1]) { deleteBackup(p[1]); return send(res, 200, { ok: true }) }
  }

  // backup / restore as a JSON file (super admins)
  if (p[0] === 'backup' && m === 'GET') {
    if (me.role !== 'super') bad('Only a super admin can do this.', 403)
    return send(res, 200, { version: 1, shop: getShop(), jobs: listAll('jobs'), inventory: { items: listAll('items'), purchases: listAll('purchases') }, expenses: listAll('expenses') })
  }
  if (p[0] === 'restore' && m === 'POST') {
    if (me.role !== 'super') bad('Only a super admin can do this.', 403)
    const b = await readBody(req, 50_000_000)
    if (!Array.isArray(b.jobs)) bad('Not a valid backup file.')
    transaction(() => {
      Object.keys(COLLECTIONS).forEach((n) => clearAll(n))
      b.jobs.filter((d) => idOk(d?.id)).forEach((d) => upsert('jobs', d))
      ;(b.inventory?.items || []).filter((d) => idOk(d?.id)).forEach((d) => upsert('items', d))
      ;(b.inventory?.purchases || []).filter((d) => idOk(d?.id)).forEach((d) => upsert('purchases', d))
      ;(b.expenses || []).filter((d) => idOk(d?.id)).forEach((d) => upsert('expenses', d))
      if (b.shop && typeof b.shop === 'object') putShop(b.shop)
    })
    return send(res, 200, { ok: true })
  }

  bad('Not found', 404)
}

// ---------- website files ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.ico': 'image/x-icon', '.json': 'application/json' }
function serveFile(req, res, url) {
  let rel = decodeURIComponent(url.pathname)
  if (rel === '/' || rel === '') rel = '/index.html'
  const file = path.resolve(DIST, '.' + rel)
  if (!file.startsWith(DIST + path.sep) && file !== DIST) { res.writeHead(403); return res.end('Forbidden') }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      if (!fs.existsSync(path.join(DIST, 'index.html'))) { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('Run "npm run build" first, then restart the server.') }
      res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found')
    }
    const ext = path.extname(file).toLowerCase()
    res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': rel.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' })
    fs.createReadStream(file).pipe(res)
  })
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  if (url.pathname.startsWith('/api/') || url.pathname === '/api') {
    try { await api(req, res, url) } catch (e) {
      if (e instanceof HttpError) return send(res, e.code, { error: e.message })
      console.error(e)
      send(res, 500, { error: 'Server error' })
    }
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end() }
  serveFile(req, res, url)
}).listen(PORT, () => { console.log(`Maruthi Motors running on http://localhost:${PORT}  (database: ${DB_PATH})`); startAutoBackup() })
