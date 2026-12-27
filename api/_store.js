// Shared helpers for the Vercel serverless functions (files starting with "_" are not public routes).
import crypto from 'node:crypto'

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || ''
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || ''
const KEY = 'mm:enquiries'

export const configured = () => !!(URL_ && TOKEN)

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(cmd) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || j.error) throw new Error(j.error || 'storage error')
  return j.result
}
export async function loadAll() {
  const raw = await redis(['GET', KEY])
  try { return raw ? JSON.parse(raw) : [] } catch { return [] }
}
export const saveAll = (rows) => redis(['SET', KEY, JSON.stringify(rows.slice(0, 1000))])

// at most 5 enquiries per visitor per 10 minutes
export async function tooMany(ip) {
  const k = 'mm:rl:' + ip
  const n = await redis(['INCR', k])
  if (n === 1) await redis(['EXPIRE', k, 600])
  return n > 5
}

export function isAdmin(req) {
  const want = process.env.ADMIN_KEY || ''
  if (!want) return true // no key configured: the admin panel works without one
  const got = String(req.headers['x-admin-key'] || '')
  if (got.length !== want.length) return false
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want))
}
export const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n)
export const newId = () => crypto.randomUUID()

export function send(res, code, body) {
  res.status(code).setHeader('cache-control', 'no-store').json(body)
}
export const bodyOf = (req) => {
  if (req.body && typeof req.body === 'object') return req.body
  try { return JSON.parse(req.body || '{}') } catch { return {} }
}
