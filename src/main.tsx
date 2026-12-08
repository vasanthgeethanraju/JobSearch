import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Sift from './sift/Sift.tsx'
import Tracker from './sift/Tracker.tsx'
import { APP_NAME } from './sift/brand.ts'

const path = window.location.pathname
document.title = path.startsWith('/tracker') ? `Tracker · ${APP_NAME}` : path.startsWith('/gjs') ? `Job boards · ${APP_NAME}` : APP_NAME

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Tiny path switch instead of a router — Vite (and vercel.json in production) serve index.html for every path */}
    {path.startsWith('/gjs') ? <App /> : path.startsWith('/tracker') ? <Tracker /> : <Sift />}
  </StrictMode>,
)
