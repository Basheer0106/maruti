import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Optional: set ADMIN_KEY (or VITE_ADMIN_KEY) where the site is built, and the same ADMIN_KEY on the server,
// to lock the enquiry list. Without it, the admin panel opens the enquiries directly.
const key = process.env.VITE_ADMIN_KEY || process.env.ADMIN_KEY || ''

export default defineConfig({
  plugins: [react()],
  define: { __ADMIN_KEY__: JSON.stringify(key) },
  server: { port: 5188, strictPort: true, host: true, proxy: { '/api': 'http://localhost:8787' } },
})
