// Talks to the Node backend (same address as the website, under /api).
import { API_URL } from './config.js'

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

async function call(method, path, body, opts = {}) {
  let r
  try {
    r = await fetch(`${API_URL}/api${path}`, {
      method, credentials: 'same-origin', keepalive: !!opts.keepalive,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch { throw new ApiError(0, 'Cannot reach the server. Check the connection.') }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    if (r.status === 401 && !opts.quiet401) onUnauthorized()
    throw new ApiError(r.status, data.error || 'Server error (' + r.status + ')')
  }
  return data
}

export const api = {
  me: () => call('GET', '/me', undefined, { quiet401: true }).then((d) => d.user),
  login: (username, password) => call('POST', '/login', { username, password }, { quiet401: true }).then((d) => d.user),
  logout: () => call('POST', '/logout', {}, { quiet401: true }),
  changePassword: (current, next) => call('POST', '/me/password', { current, next }),
  users: () => call('GET', '/users'),
  saveUser: (u) => (u.id && !u.isNew ? call('PUT', '/users/' + u.id, u) : call('POST', '/users', u)),
  deleteUser: (id) => call('DELETE', '/users/' + id),
  list: (name) => call('GET', '/data/' + name),
  sync: (name, upserts, deletes, opts) => call('POST', `/data/${name}/sync`, { upserts, deletes }, opts),
  getSettings: () => call('GET', '/settings'),
  putSettings: (shop, opts) => call('PUT', '/settings', shop, opts),
  takeCounters: () => call('POST', '/counters/take', {}),
  enquiries: () => call('GET', '/enquiries'),
  setEnquiryStatus: (id, status) => call('PATCH', '/enquiries/' + id, { status }),
  deleteEnquiry: (id) => call('DELETE', '/enquiries/' + id),
  backups: () => call('GET', '/backups'),
  createBackupNow: () => call('POST', '/backups', {}),
  deleteBackupFile: (name) => call('DELETE', '/backups/' + name),
  backup: () => call('GET', '/backup'),
  restore: (data) => call('POST', '/restore', data),
}
