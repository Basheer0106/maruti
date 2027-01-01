// Password hashing (scrypt) and login sessions (random token in a cookie, only its hash is stored).
import crypto from 'node:crypto'
import { db } from './db.js'
import { PERMS, permsOf } from './repo.js'

// Rules for every NEW password (login with an older password still works until it is changed).
export const passwordProblem = (pw) => {
  const p = String(pw ?? '')
  if (p.length < 8) return 'Password must be at least 8 characters.'
  if (/\s/.test(p)) return 'Password cannot contain spaces.'
  if (!/[A-Z]/.test(p)) return 'Password needs an uppercase letter (A-Z).'
  if (!/[a-z]/.test(p)) return 'Password needs a lowercase letter (a-z).'
  if (!/[0-9]/.test(p)) return 'Password needs a number (0-9).'
  if (!/[^A-Za-z0-9]/.test(p)) return 'Password needs a special character (for example @ # $ % & !).'
  return ''
}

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

// A user row plus its permissions as { perm: true/false }.
export const withPerms = (u) => ({ ...u, perms: permsOf(u.id) })
export const publicUser = (u) => ({ id: u.id, name: u.name, username: u.username, role: u.role, boss: u.boss_id || '', active: !!u.active, perms: u.perms || permsOf(u.id) })

export function userFromToken(token) {
  if (!token) return null
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now())
  const row = db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`).get(sha(token), Date.now())
  return row && row.active ? withPerms(row) : null
}

export { PERMS }
export const can = (u, ...needed) => u.role === 'super' || needed.some((k) => u.perms?.[k])
