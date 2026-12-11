import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fonts are bundled with the app rather than loaded from Google Fonts, so no request leaves this site
import '@fontsource/geist-sans/400.css'
import '@fontsource/geist-sans/500.css'
import '@fontsource/geist-sans/600.css'
import '@fontsource/geist-sans/700.css'
import '@fontsource/geist-mono/400.css'
import '@fontsource/geist-mono/500.css'
import './index.css'
import App from './App.tsx'
import Sift from './sift/Sift.tsx'
import Tracker from './sift/Tracker.tsx'
import Admin from './admin/Admin.tsx'
import { APP_NAME } from './sift/brand.ts'

const path = window.location.pathname
document.title = path.startsWith('/admin') ? `Admin · ${APP_NAME}` : path.startsWith('/tracker') ? `Tracker · ${APP_NAME}` : path.startsWith('/gjs') ? `Job boards · ${APP_NAME}` : APP_NAME

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Tiny path switch instead of a router — Vite (and vercel.json in production) serve index.html for every path */}
    {path.startsWith('/admin') ? <Admin /> : path.startsWith('/gjs') ? <App /> : path.startsWith('/tracker') ? <Tracker /> : <Sift />}
  </StrictMode>,
)
