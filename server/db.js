// SQLite database (Node's built-in node:sqlite, Node 22.5+). One file: server/data/maruthi.db
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { LOOKUPS, SCHEMA } from './schema.js'
import { DB_PATH } from './paths.js'

export { DB_PATH }
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })

export const db = new DatabaseSync(DB_PATH)
db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;')

export function transaction(fn) {
  db.exec('BEGIN')
  try { const r = fn(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e }
}

const columns = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name)

// ---- the first version stored each record as one JSON text; read it out before the tables are rebuilt ----
export function readLegacy() {
  const legacyUsers = columns('users').includes('perms')
  const legacyData = columns('jobs').includes('data')
  if (!legacyUsers && !legacyData) return null
  const out = { users: [], shop: null, jobs: [], items: [], purchases: [], expenses: [] }
  if (legacyUsers) {
    out.users = db.prepare('SELECT * FROM users ORDER BY rowid').all().map((u) => ({ id: u.id, username: u.username, name: u.name, role: u.role, boss: u.boss || '', active: u.active, perms: JSON.parse(u.perms || '{}'), pw: u.pw, created_at: u.created_at }))
  }
  if (legacyData) {
    const docs = (t) => db.prepare(`SELECT data FROM ${t} ORDER BY rowid`).all().map((r) => JSON.parse(r.data))
    out.jobs = docs('jobs'); out.items = docs('inv_items'); out.purchases = docs('inv_purchases'); out.expenses = docs('expenses')
    const s = db.prepare("SELECT value FROM settings WHERE key = 'shop'").get()
    out.shop = s ? JSON.parse(s.value) : null
  }
  return out
}

const LEGACY_TABLES = ['sessions', 'settings', 'inv_purchases', 'inv_items', 'expenses', 'jobs', 'users']
function dropLegacy() {
  db.exec('PRAGMA foreign_keys = OFF')
  LEGACY_TABLES.forEach((t) => db.exec(`DROP TABLE IF EXISTS ${t}`))
  db.exec('PRAGMA foreign_keys = ON')
}

export const legacy = readLegacy()
if (legacy) dropLegacy()
// the running-number table only allowed three counters; databases made before the slip and pre-invoice numbers get it rebuilt
const oldCounters = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'counters'").get()
const rebuildCounters = !!oldCounters && !oldCounters.sql.includes("'pi'")
if (rebuildCounters) db.exec('ALTER TABLE counters RENAME TO counters_old')
db.exec(SCHEMA)
if (rebuildCounters) db.exec('INSERT INTO counters (name, value) SELECT name, value FROM counters_old; DROP TABLE counters_old')
if (!columns('job_slips').includes('slip_no')) db.exec("ALTER TABLE job_slips ADD COLUMN slip_no TEXT NOT NULL DEFAULT ''")
if (!columns('invoices').includes('pre_invoice_no')) db.exec("ALTER TABLE invoices ADD COLUMN pre_invoice_no TEXT NOT NULL DEFAULT ''")
if (!columns('shop_bank').includes('upi_id')) db.exec("ALTER TABLE shop_bank ADD COLUMN upi_id TEXT NOT NULL DEFAULT ''") // databases made before the UPI field
for (const [table, values] of Object.entries(LOOKUPS)) {
  const ins = db.prepare(`INSERT OR IGNORE INTO ${table} (${table === 'permissions' ? 'perm' : 'name'}) VALUES (?)`)
  values.forEach((v) => ins.run(v))
}
