// Database backups: consistent snapshots of the SQLite file, made while the app keeps running.
// Folder: server/data/backups (or BACKUP_DIR). The newest BACKUP_KEEP files are kept (default 30).
import fs from 'node:fs'
import path from 'node:path'
import { BACKUP_DIR } from './paths.js'

export { BACKUP_DIR }
const KEEP = Math.max(1, Number(process.env.BACKUP_KEEP) || 30)
const NAME = /^maruthi-\d{4}-\d{2}-\d{2}-\d{4}(-[a-z]+)?\.db$/

const stamp = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

export const isBackupName = (n) => NAME.test(String(n))
export const backupPath = (n) => path.join(BACKUP_DIR, n)

export function listBackups() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true })
  return fs.readdirSync(BACKUP_DIR).filter((n) => NAME.test(n)).map((n) => {
    const st = fs.statSync(backupPath(n))
    return { name: n, size: st.size, createdAt: st.mtime.toISOString(), kind: /-auto\.db$/.test(n) ? 'automatic' : 'manual' }
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function createBackup(kind = 'manual') {
  const { db } = await import('./db.js') // opened only when a backup is really made
  fs.mkdirSync(BACKUP_DIR, { recursive: true })
  let name = `maruthi-${stamp()}${kind === 'auto' ? '-auto' : ''}.db`
  let n = 1
  while (fs.existsSync(backupPath(name))) name = `maruthi-${stamp()}-${kind === 'auto' ? 'auto' : 'manual'}${'x'.repeat(n++)}.db`
  const file = backupPath(name)
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`) // writes a clean, consistent copy of the whole database
  prune()
  return { name, size: fs.statSync(file).size }
}

function prune() {
  const all = listBackups()
  all.slice(KEEP).forEach((b) => { try { fs.unlinkSync(backupPath(b.name)) } catch { /* ignore */ } })
}

export function deleteBackup(name) { if (isBackupName(name) && fs.existsSync(backupPath(name))) fs.unlinkSync(backupPath(name)) }

// one automatic backup a day: right after start (if the newest is over a day old), then checked every hour
export function startAutoBackup() {
  const tick = async () => {
    try {
      const newest = listBackups()[0]
      if (!newest || Date.now() - new Date(newest.createdAt).getTime() > 23 * 3600 * 1000) { const b = await createBackup('auto'); console.log('Automatic backup:', b.name) }
    } catch (e) { console.error('Automatic backup failed:', e.message) }
  }
  tick()
  setInterval(tick, 3600 * 1000).unref()
}
