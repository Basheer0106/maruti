// SQLite database (Node's built-in node:sqlite, Node 22.5+). One file: server/data/maruthi.db
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const DB_PATH = process.env.DB_PATH || path.join(here, 'data', 'maruthi.db')
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })

export const db = new DatabaseSync(DB_PATH)
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super', 'staff')),
  boss TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  perms TEXT NOT NULL DEFAULT '{}',
  pw TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY, customer_name TEXT, phone TEXT, vehicle_no TEXT, status TEXT,
  created_at TEXT, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS jobs_phone ON jobs(phone);
CREATE INDEX IF NOT EXISTS jobs_vehicle ON jobs(vehicle_no);

CREATE TABLE IF NOT EXISTS inv_items (
  id TEXT PRIMARY KEY, code TEXT, name TEXT, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS inv_purchases (
  id TEXT PRIMARY KEY, item_id TEXT, date TEXT, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS purchases_date ON inv_purchases(date);
CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY, date TEXT, category TEXT, amount REAL, updated_at TEXT NOT NULL, data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS expenses_date ON expenses(date);

CREATE TABLE IF NOT EXISTS enquiries (
  id TEXT PRIMARY KEY, created_at TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL,
  vehicle TEXT, service TEXT, message TEXT, status TEXT NOT NULL DEFAULT 'New'
);
`)

// Collections stored as one JSON document per row plus a few searchable columns.
export const COLLECTIONS = {
  jobs: { table: 'jobs', cols: (d) => ({ customer_name: d.customer?.name ?? '', phone: d.customer?.phone ?? '', vehicle_no: d.vehicle?.no ?? '', status: d.status ?? '', created_at: d.createdAt ?? '' }) },
  items: { table: 'inv_items', cols: (d) => ({ code: d.code ?? '', name: d.name ?? '' }) },
  purchases: { table: 'inv_purchases', cols: (d) => ({ item_id: d.itemId ?? '', date: d.date ?? '' }) },
  expenses: { table: 'expenses', cols: (d) => ({ date: d.date ?? '', category: d.category ?? '', amount: Number(d.amount) || 0 }) },
}

export const listAll = (name) => db.prepare(`SELECT data FROM ${COLLECTIONS[name].table} ORDER BY rowid`).all().map((r) => JSON.parse(r.data))

export function upsert(name, doc) {
  const { table, cols } = COLLECTIONS[name]
  const c = cols(doc)
  const keys = Object.keys(c)
  const sql = `INSERT INTO ${table} (id, ${keys.join(', ')}, updated_at, data) VALUES (?, ${keys.map(() => '?').join(', ')}, ?, ?)
    ON CONFLICT(id) DO UPDATE SET ${keys.map((k) => `${k}=excluded.${k}`).join(', ')}, updated_at=excluded.updated_at, data=excluded.data`
  db.prepare(sql).run(doc.id, ...keys.map((k) => c[k]), new Date().toISOString(), JSON.stringify(doc))
}
export const remove = (name, id) => db.prepare(`DELETE FROM ${COLLECTIONS[name].table} WHERE id = ?`).run(id)
export const getDoc = (name, id) => {
  const r = db.prepare(`SELECT data FROM ${COLLECTIONS[name].table} WHERE id = ?`).get(id)
  return r ? JSON.parse(r.data) : null
}

export function transaction(fn) {
  db.exec('BEGIN')
  try { const r = fn(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e }
}

export const getSetting = (key, fallback = null) => {
  const r = db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
  return r ? JSON.parse(r.value) : fallback
}
export const setSetting = (key, value) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value))
