import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { devApi } from './server/devApi'

// `npm run preview` sends the same security headers as production (vercel.json), so the CSP can be tested locally.
// Not in dev: Vite's hot reload needs inline scripts that the CSP blocks.
const vercel: { headers: { headers: { key: string; value: string }[] }[] } = JSON.parse(readFileSync('vercel.json', 'utf8'))
const productionHeaders = Object.fromEntries(vercel.headers[0].headers.map(h => [h.key, h.value]))

// Server-only settings from .env, for the api/ functions that run in dev (see server/devApi.ts).
// They go to the dev server's process.env only. The browser only ever sees variables named VITE_*.
const SERVER_ENV = ['GEMINI_API_KEY', 'GEMINI_MODEL', 'ADMIN_PASSWORD']

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of SERVER_ENV) if (env[key] && !process.env[key]) process.env[key] = env[key]

  return {
    plugins: [react(), tailwindcss(), devApi()],
    server: {
      port: 5050,
    },
    preview: {
      headers: productionHeaders,
    },
  }
})
