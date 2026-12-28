// npm run backup                      -> makes a backup now
// npm run restore -- <backup-file>    -> puts a backup in place (stop the server first!)
import fs from 'node:fs'
import path from 'node:path'
import { DB_PATH, BACKUP_DIR } from './paths.js'
import { backupPath, createBackup, isBackupName, listBackups } from './backup.js'

const [cmd, arg] = process.argv.slice(2)
if (cmd === 'backup') {
  const b = await createBackup('manual')
  console.log(`Backup saved: ${backupPath(b.name)} (${Math.round(b.size / 1024)} KB)`)
} else if (cmd === 'restore') {
  const file = arg && (fs.existsSync(arg) ? arg : isBackupName(arg) ? backupPath(arg) : '')
  if (!file) {
    console.log('Usage: npm run restore -- <backup file>\nBackups in ' + BACKUP_DIR + ':\n' + (listBackups().map((b) => '  ' + b.name).join('\n') || '  (none)'))
    process.exit(1)
  }
  const keep = DB_PATH + '.before-restore'
  fs.copyFileSync(DB_PATH, keep)
  for (const ext of ['-wal', '-shm']) fs.rmSync(DB_PATH + ext, { force: true })
  fs.copyFileSync(file, DB_PATH)
  console.log(`Restored ${path.basename(file)}. The database you had before is saved as ${keep}.`)
} else {
  console.log('Use: backup | restore <file>')
}
