import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// `npm run preview` sends the same security headers as production (vercel.json), so the CSP can be tested locally.
// Not in dev: Vite's hot reload needs inline scripts that the CSP blocks.
const vercel: { headers: { headers: { key: string; value: string }[] }[] } = JSON.parse(readFileSync('vercel.json', 'utf8'))
const productionHeaders = Object.fromEntries(vercel.headers[0].headers.map(h => [h.key, h.value]))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5050,
  },
  preview: {
    headers: productionHeaders,
  },
})
