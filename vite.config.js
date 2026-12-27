import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'

// The admin panel sends this key to the enquiry server by itself, so nobody has to type it.
// Production: set ADMIN_KEY (or VITE_ADMIN_KEY) where the site is built; the same value must be set on the server.
// Local development: read from server/data/admin.key.
// NOTE: the key becomes part of the built site, so keep the enquiry data limited to names and phone numbers.
let key = process.env.VITE_ADMIN_KEY || process.env.ADMIN_KEY || ''
try { if (!key) key = fs.readFileSync('server/data/admin.key', 'utf8').trim() } catch {}

export default defineConfig({
  plugins: [react()],
  define: { __ADMIN_KEY__: JSON.stringify(key) },
  server: { port: 5188, strictPort: true, host: true, proxy: { '/api': 'http://localhost:8787' } },
})
