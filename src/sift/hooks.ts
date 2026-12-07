import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark' | 'system'

// Same "theme" key as the /gjs page, so both pages stay in sync
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return (localStorage.getItem('theme') as Theme) || 'system'
    } catch {
      return 'system'
    }
  })

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () =>
      document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && media.matches))
    apply()
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // storage unavailable — theme still applies for this visit
    }
    if (theme !== 'system') return
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  return [theme, setTheme] as const
}
