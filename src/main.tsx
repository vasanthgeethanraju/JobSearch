import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Sift from './sift/Sift.tsx'
import { APP_NAME } from './sift/brand.ts'

document.title = APP_NAME

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Tiny path switch instead of a router — Vite serves index.html for /gjs too */}
    {window.location.pathname.startsWith('/gjs') ? <App /> : <Sift />}
  </StrictMode>,
)
