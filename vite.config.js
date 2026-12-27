import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'

// The admin panel sends this key to the enquiry server automatically (no typing).
// Set ADMIN_KEY / VITE_ADMIN_KEY for production; in development it is read from server/data/admin.key.
let key = process.env.VITE_ADMIN_KEY || process.env.ADMIN_KEY || ''
try { if (!key) key = fs.readFileSync('server/data/admin.key', 'utf8').trim() } catch {}

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Only the local dev server gets the key automatically. In a public build the admin types it once.
  define: { __ADMIN_KEY__: JSON.stringify(command === 'serve' ? key : (process.env.VITE_ADMIN_KEY || '')) },
  server: { port: 5188, strictPort: true, host: true, proxy: { '/api': 'http://localhost:8787' } },
}))
