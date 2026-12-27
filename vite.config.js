import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In development the website runs on :5188 and forwards /api to the Node backend on :8787 (npm run server).
export default defineConfig({
  plugins: [react()],
  server: { port: 5188, strictPort: true, host: true, proxy: { '/api': { target: 'http://localhost:8787', xfwd: true } } },
})
