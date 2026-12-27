// Adds the small demo data set (4 customers, 5 items, purchases, expenses) and 5 staff under each super admin.
// Usage: npm run seed:demo        (only when the database has no jobs yet; add --force to add anyway)
import { transaction, db } from './db.js'
import { hashPassword } from './auth.js'
import { PERMS, createUser, getShop, listAll, putShop, upsert } from './repo.js'
import { buildDemo } from '../src/demo.js'
import { DEFAULT_SETTINGS } from '../src/utils.js'

const force = process.argv.includes('--force')
if (listAll('jobs').length && !force) { console.log('Database already has jobs. Use --force to add the demo data anyway.'); process.exit(0) }

// the two super admins are created by the server on its first start; create them here too if it never ran
if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0) {
  const pw = hashPassword(process.env.ADMIN_PASSWORD || 'Maruthi@123')
  createUser({ id: 'super1', username: 'admin1', name: 'Super Admin 1', role: 'super', pw })
  createUser({ id: 'super2', username: 'admin2', name: 'Super Admin 2', role: 'super', pw })
}

const shop = { ...DEFAULT_SETTINGS, ...(getShop() || {}) }
const d = buildDemo(shop)
const staffAreas = ['dashboard', 'customers', 'jobs', 'slips', 'estimates', 'jobcards', 'proforma', 'invoices', 'payments', 'inventory']
const staffPerms = Object.fromEntries(PERMS.map((k) => [k, staffAreas.includes(k)]))
const STAFF = {
  super1: [['Murugan', 'staff1a'], ['Raja', 'staff1b'], ['Karthik', 'staff1c'], ['Suresh', 'staff1d'], ['Ravi', 'staff1e']],
  super2: [['Senthil', 'staff2a'], ['Arun', 'staff2b'], ['Dinesh', 'staff2c'], ['Prakash', 'staff2d'], ['Selvam', 'staff2e']],
}
const PW = process.env.STAFF_PASSWORD || 'Staff@123'

transaction(() => {
  // staff first, so the demo jobs can point to the person who billed them
  for (const [boss, list] of Object.entries(STAFF)) {
    for (const [name, username] of list) {
      if (!db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) createUser({ id: 'staff-' + username, username, name, role: 'staff', boss, perms: staffPerms, pw: hashPassword(PW) })
    }
  }
  d.items.forEach((i) => upsert('items', i))
  d.jobs.forEach((j) => upsert('jobs', j))
  d.purchases.forEach((p) => upsert('purchases', p))
  d.expenses.forEach((e) => upsert('expenses', e))
  putShop({ ...shop, counters: d.counters })
})
console.log(`Demo data added: ${d.jobs.length} jobs, ${d.items.length} items, ${d.purchases.length} purchases, ${d.expenses.length} expenses, 10 staff (password "${PW}").`)
