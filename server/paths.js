// Where the database and its backups live (kept apart from db.js so tools can use the paths without opening the database).
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const DB_PATH = process.env.DB_PATH || path.join(here, 'data', 'maruthi.db')
export const BACKUP_DIR = process.env.BACKUP_DIR || path.join(here, 'data', 'backups')
