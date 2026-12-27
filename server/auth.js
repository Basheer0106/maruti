// Password hashing (scrypt) and login sessions (random token in a cookie, only its hash is stored).
import crypto from 'node:crypto'
import { db } from './db.js'

export const hashPassword = (pw) => {
  const salt = crypto.randomBytes(16)
  return salt.toString('hex') + ':' + crypto.scryptSync(pw, salt, 64).toString('hex')
}
export const checkPassword = (pw, stored) => {
  const [salt, hash] = String(stored).split(':')
  if (!salt || !hash) return false
  const test = crypto.scryptSync(pw, Buffer.from(salt, 'hex'), 64)
  const want = Buffer.from(hash, 'hex')
  return test.length === want.length && crypto.timingSafeEqual(test, want)
}

const DAYS = 30
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex')

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex')
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha(token), userId, Date.now() + DAYS * 86400000)
  return token
}
export const destroySession = (token) => token && db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(token))
export const destroyUserSessions = (userId) => db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId)

export const publicUser = (u) => ({ id: u.id, name: u.name, username: u.username, role: u.role, boss: u.boss || '', active: !!u.active, perms: JSON.parse(u.perms || '{}') })

export function userFromToken(token) {
  if (!token) return null
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now())
  const row = db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`).get(sha(token), Date.now())
  return row && row.active ? row : null
}

// Everything the front end can ask for, by permission. Super admins may do everything.
export const PERMS = ['dashboard', 'customers', 'jobs', 'slips', 'estimates', 'jobcards', 'proforma', 'invoices', 'payments', 'inventory', 'expenses', 'enquiries', 'reports', 'settings']
export const can = (u, ...needed) => u.role === 'super' || needed.some((k) => JSON.parse(u.perms || '{}')[k])
