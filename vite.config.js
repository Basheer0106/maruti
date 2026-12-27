import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'

// The admin panel sends this key to the enquiry server automatically (no typing).
// Set ADMIN_KEY / VITE_ADMIN_KEY for production; in development it is read from server/data/admin.key.
let key = process.env.VITE_ADMIN_KEY || process.env.ADMIN_KEY || ''
try { if (!key) key = fs.readFileSync('server/data/admin.key', 'utf8').trim() } catch {}

export default defineConfig({
  plugins: [react()],
  define: { __ADMIN_KEY__: JSON.stringify(key) },
  server: { port: 5188, strictPort: true, host: true, proxy: { '/api': 'http://localhost:8787' } },
})
