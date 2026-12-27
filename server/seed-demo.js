// Adds the small demo data set (4 customers, 5 items, purchases, expenses) and 5 staff under each super admin.
// Usage: npm run seed:demo        (only when the database has no jobs yet; add --force to add anyway)
import crypto from 'node:crypto'
import { db, setSetting, getSetting, upsert, listAll, transaction } from './db.js'
import { hashPassword } from './auth.js'
import { buildDemo } from '../src/demo.js'
import { DEFAULT_SETTINGS } from '../src/utils.js'

const force = process.argv.includes('--force')
if (listAll('jobs').length && !force) { console.log('Database already has jobs. Use --force to add the demo data anyway.'); process.exit(0) }

const shop = { ...DEFAULT_SETTINGS, ...(getSetting('shop') || {}) }
const d = buildDemo(shop)
const PERMS = ['dashboard', 'customers', 'jobs', 'slips', 'estimates', 'jobcards', 'proforma', 'invoices', 'payments', 'inventory', 'expenses', 'enquiries', 'reports', 'settings']
const staffPerms = Object.fromEntries(PERMS.map((k) => [k, ['dashboard', 'customers', 'jobs', 'slips', 'estimates', 'jobcards', 'proforma', 'invoices', 'payments', 'inventory'].includes(k)]))
const STAFF = {
  super1: [['Murugan', 'staff1a'], ['Raja', 'staff1b'], ['Karthik', 'staff1c'], ['Suresh', 'staff1d'], ['Ravi', 'staff1e']],
  super2: [['Senthil', 'staff2a'], ['Arun', 'staff2b'], ['Dinesh', 'staff2c'], ['Prakash', 'staff2d'], ['Selvam', 'staff2e']],
}
const PW = process.env.STAFF_PASSWORD || 'Staff@123'

transaction(() => {
  d.jobs.forEach((j) => upsert('jobs', j))
  d.items.forEach((i) => upsert('items', i))
  d.purchases.forEach((p) => upsert('purchases', p))
  d.expenses.forEach((e) => upsert('expenses', e))
  setSetting('shop', { ...shop, counters: d.counters })
  const ins = db.prepare('INSERT OR IGNORE INTO users (id, username, name, role, boss, active, perms, pw, created_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)')
  for (const [boss, list] of Object.entries(STAFF)) {
    for (const [name, username] of list) ins.run('staff-' + username, username, name, 'staff', boss, JSON.stringify(staffPerms), hashPassword(PW), new Date().toISOString())
  }
})
console.log(`Demo data added: ${d.jobs.length} jobs, ${d.items.length} items, ${d.purchases.length} purchases, ${d.expenses.length} expenses, 10 staff (password "${PW}").`)
void crypto
