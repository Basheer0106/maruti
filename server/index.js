// Tiny enquiry server – no dependencies. Run: node server/index.js
//   PUBLIC:  POST /api/enquiries            (website contact form)
//   ADMIN:   GET/PATCH/DELETE /api/enquiries (header  x-admin-key: <ADMIN_KEY>)
// Env: PORT (8787), ADMIN_KEY (generated on first run if missing), ALLOW_ORIGIN (default *), DATA_DIR (./server/data)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const dir = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), 'data')
fs.mkdirSync(dir, { recursive: true })
const dbFile = path.join(dir, 'enquiries.json')
const keyFile = path.join(dir, 'admin.key')
const PORT = Number(process.env.PORT || 8787)
const ORIGIN = process.env.ALLOW_ORIGIN || '*'

let ADMIN_KEY = process.env.ADMIN_KEY
if (!ADMIN_KEY) {
  if (fs.existsSync(keyFile)) ADMIN_KEY = fs.readFileSync(keyFile, 'utf8').trim()
  else { ADMIN_KEY = crypto.randomBytes(18).toString('base64url'); fs.writeFileSync(keyFile, ADMIN_KEY, { mode: 0o600 }); console.log('Generated admin key (also saved in server/data/admin.key):', ADMIN_KEY) }
}

const load = () => { try { return JSON.parse(fs.readFileSync(dbFile, 'utf8')) } catch { return [] } }
const save = (rows) => fs.writeFileSync(dbFile, JSON.stringify(rows, null, 1))
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n)
const isAdmin = (req) => {
  const got = Buffer.from(String(req.headers['x-admin-key'] || ''))
  const want = Buffer.from(ADMIN_KEY)
  return got.length === want.length && crypto.timingSafeEqual(got, want)
}
const hits = new Map() // simple per-IP limit: 5 enquiries / 10 min
const limited = (ip) => {
  const now = Date.now()
  const list = (hits.get(ip) || []).filter((t) => now - t < 600000)
  list.push(now); hits.set(ip, list)
  return list.length > 5
}

const send = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': ORIGIN, 'access-control-allow-headers': 'content-type,x-admin-key', 'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS' })
  res.end(JSON.stringify(body))
}
const readBody = (req) => new Promise((ok, bad) => {
  let d = ''
  req.on('data', (c) => { d += c; if (d.length > 20000) { bad(new Error('too big')); req.destroy() } })
  req.on('end', () => { try { ok(JSON.parse(d || '{}')) } catch { bad(new Error('bad json')) } })
})

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  if (req.method === 'OPTIONS') return send(res, 204, {})
  const m = url.pathname.match(/^\/api\/enquiries(?:\/([\w-]+))?$/)
  if (!m) return send(res, 404, { error: 'not found' })
  try {
    if (req.method === 'POST' && !m[1]) {
      if (limited(req.socket.remoteAddress)) return send(res, 429, { error: 'Too many enquiries, please call us.' })
      const b = await readBody(req)
      const phone = clean(b.phone, 20)
      const name = clean(b.name, 80)
      if (!name || phone.replace(/\D/g, '').length < 10) return send(res, 400, { error: 'Name and a 10-digit mobile number are required.' })
      const row = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), name, phone, vehicle: clean(b.vehicle, 80), service: clean(b.service, 60), message: clean(b.message, 1000), status: 'New' }
      const rows = load(); rows.unshift(row); save(rows)
      return send(res, 201, { ok: true })
    }
    if (!isAdmin(req)) return send(res, 401, { error: 'Wrong admin key' })
    if (req.method === 'GET' && !m[1]) return send(res, 200, load())
    if (req.method === 'PATCH' && m[1]) {
      const b = await readBody(req)
      const rows = load(); const r = rows.find((x) => x.id === m[1])
      if (!r) return send(res, 404, { error: 'not found' })
      if (['New', 'Called', 'Closed'].includes(b.status)) r.status = b.status
      save(rows); return send(res, 200, r)
    }
    if (req.method === 'DELETE' && m[1]) { save(load().filter((x) => x.id !== m[1])); return send(res, 200, { ok: true }) }
    send(res, 405, { error: 'method not allowed' })
  } catch (e) { send(res, 400, { error: e.message }) }
}).listen(PORT, () => console.log('Enquiry server on http://localhost:' + PORT))
