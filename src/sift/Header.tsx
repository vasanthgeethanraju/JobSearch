import { ListFilter, Monitor, Moon, Sun } from 'lucide-react'
import { muted } from './ui'
import { APP_NAME } from './brand'
import { useTheme } from './hooks'
import type { Theme } from './hooks'

const NEXT_THEME: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' }
const THEME_ICON = { light: Sun, dark: Moon, system: Monitor }

const navClass = (isActive: boolean) =>
  `px-3 py-1.5 rounded-md ${isActive ? 'bg-zinc-100 dark:bg-zinc-800 font-medium' : `${muted} hover:text-zinc-900 dark:hover:text-zinc-100`}`

interface Props {
  active: 'jobs' | 'tracker'
  appliedCount: number
}

function Header({ active, appliedCount }: Props) {
  const [theme, setTheme] = useTheme()
  const ThemeIcon = THEME_ICON[theme]

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur">
      <div className="mx-auto max-w-7xl h-14 px-4 flex items-center gap-4 sm:gap-8">
        <a href="/" aria-label={APP_NAME} className="shrink-0 flex items-center gap-2 font-semibold tracking-tight whitespace-nowrap">
          <span className="grid place-items-center size-7 rounded-lg bg-indigo-600 text-white">
            <ListFilter size={16} strokeWidth={2.5} />
          </span>
          {/* Phones show just the logo — the full name doesn't fit next to the nav */}
          <span className="hidden sm:inline">{APP_NAME}</span>
        </a>

        <nav className="flex gap-1 text-sm">
          <a href="/" className={navClass(active === 'jobs')}>Jobs</a>
          <a href="/tracker" className={`${navClass(active === 'tracker')} flex items-center gap-1.5`}>
            Tracker
            {appliedCount > 0 && (
              <span className="grid place-items-center min-w-5 h-5 px-1 rounded-full bg-indigo-600 text-white text-xs">{appliedCount}</span>
            )}
          </a>
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => setTheme(NEXT_THEME[theme])}
            title={`Theme: ${theme} (click to change)`}
            className={`cursor-pointer grid place-items-center size-9 rounded-md ${muted} hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100`}
          >
            <ThemeIcon size={18} />
          </button>
        </div>
      </div>
    </header>
  )
}

export default Header
