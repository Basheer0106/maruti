import { uid } from './utils.js'

// Access areas that can be switched on/off for each user.
export const PERMS = [
  ['dashboard', 'Dashboard'],
  ['customers', 'Customers'],
  ['jobs', 'All Jobs'],
  ['slips', 'Inventory Slips'],
  ['estimates', 'Estimates'],
  ['jobcards', 'Job Cards'],
  ['proforma', 'Pre-Invoices'],
  ['invoices', 'Invoices'],
  ['payments', 'Record payments'],
  ['inventory', 'Inventory & purchases'],
  ['expenses', 'Expenses'],
  ['enquiries', 'Website enquiries'],
  ['reports', 'Reports & profit'],
  ['settings', 'Shop settings'],
]
export const allPerms = () => Object.fromEntries(PERMS.map(([k]) => [k, true]))
export const noPerms = () => Object.fromEntries(PERMS.map(([k]) => [k, false]))

// ---- small synchronous SHA-256 (works on http and https) ----
function sha256(str) {
  const K = []
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
  let p = 0
  for (let c = 2; p < 64; c++) {
    let prime = true
    for (let d = 2; d * d <= c; d++) if (c % d === 0) { prime = false; break }
    if (prime) K[p++] = (Math.pow(c, 1 / 3) * 4294967296) | 0
  }
  const bytes = unescape(encodeURIComponent(str)).split('').map((c) => c.charCodeAt(0))
  const bitLen = bytes.length * 8
  bytes.push(0x80)
  while (bytes.length % 64 !== 56) bytes.push(0)
  for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bitLen >>> (i * 8)) & 255)
  const rr = (x, n) => (x >>> n) | (x << (32 - n))
  for (let o = 0; o < bytes.length; o += 64) {
    const w = []
    for (let i = 0; i < 16; i++) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3]
    for (let i = 16; i < 64; i++) {
      const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0
    }
    let [a, b, c, d, e, f, g, h] = H
    for (let i = 0; i < 64; i++) {
      const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const t1 = (h + S1 + ch + K[i] + w[i]) | 0
      const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const t2 = (S0 + maj) | 0
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('')
}
export const hashPw = (pw) => sha256('mm-salt:' + pw)

export const DEFAULT_PASSWORD = 'Maruthi@123'

// Exactly two super admins exist from the start; only they can create other users.
export function seedUsers() {
  return [
    { id: 'super1', name: 'Super Admin 1', username: 'admin1', pw: hashPw(DEFAULT_PASSWORD), role: 'super', perms: allPerms(), active: true },
    { id: 'super2', name: 'Super Admin 2', username: 'admin2', pw: hashPw(DEFAULT_PASSWORD), role: 'super', perms: allPerms(), active: true },
  ]
}
export const newStaff = () => ({ id: uid(), name: '', username: '', pw: '', role: 'staff', boss: '', perms: { ...noPerms(), dashboard: true, customers: true }, active: true })

export const DEFAULT_STAFF_PASSWORD = 'Staff@123'
const STAFF = {
  super1: [['Murugan', 'staff1a'], ['Raja', 'staff1b'], ['Karthik', 'staff1c'], ['Suresh', 'staff1d'], ['Ravi', 'staff1e']],
  super2: [['Senthil', 'staff2a'], ['Arun', 'staff2b'], ['Dinesh', 'staff2c'], ['Prakash', 'staff2d'], ['Selvam', 'staff2e']],
}
// 5 staff under each super admin (demo accounts – change the passwords).
export function seedStaff() {
  const perms = { ...noPerms(), dashboard: true, customers: true, jobs: true, slips: true, estimates: true, jobcards: true, proforma: true, invoices: true, payments: true, inventory: true }
  return Object.entries(STAFF).flatMap(([boss, list]) =>
    list.map(([name, username]) => ({ id: 'staff-' + username, name, username, pw: hashPw(DEFAULT_STAFF_PASSWORD), role: 'staff', boss, perms: { ...perms }, active: true })))
}
