import { BriefcaseBusiness, Monitor, Moon, Sun } from 'lucide-react'
import { muted } from './ui'
import { APP_NAME } from './brand'
import { useTheme } from './hooks'
import type { Theme } from './hooks'

const NEXT_THEME: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' }
const THEME_ICON = { light: Sun, dark: Moon, system: Monitor }

// lucide dropped brand logos, so this is GitHub's mark (Octicons "mark-github")
function GitHubIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  )
}

const iconButton = `cursor-pointer grid place-items-center size-9 rounded-md ${muted} hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100`

const navClass = (isActive: boolean) =>
  `px-3 py-1.5 rounded-md ${isActive ? 'bg-zinc-100 dark:bg-zinc-800 font-medium' : `${muted} hover:text-zinc-900 dark:hover:text-zinc-100`}`

interface Props {
  active: 'jobs' | 'tracker' | null // null on pages outside the nav, like /admin
  appliedCount: number
}

function Header({ active, appliedCount }: Props) {
  const [theme, setTheme] = useTheme()
  const ThemeIcon = THEME_ICON[theme]

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur">
      <div className="mx-auto max-w-7xl h-14 px-4 flex items-center gap-4 sm:gap-8">
        <a href="/" aria-label={APP_NAME} className="shrink-0 flex items-center gap-2 font-semibold tracking-tight whitespace-nowrap">
          <span className="grid place-items-center size-7 rounded-lg bg-brand text-brand-fg">
            <BriefcaseBusiness size={16} strokeWidth={2.25} />
          </span>
          {/* Phones show just the logo — the full name doesn't fit next to the nav */}
          <span className="hidden sm:inline">{APP_NAME}</span>
        </a>

        <nav className="flex gap-1 text-sm">
          <a href="/" className={navClass(active === 'jobs')}>Jobs</a>
          <a href="/tracker" className={`${navClass(active === 'tracker')} flex items-center gap-1.5`}>
            Tracker
            {appliedCount > 0 && (
              <span className="grid place-items-center min-w-5 h-5 px-1 rounded-full bg-brand text-brand-fg text-xs">{appliedCount}</span>
            )}
          </a>
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <a
            href="https://github.com/vasanthgeethanraju/JobSearch"
            target="_blank"
            rel="noreferrer"
            title="Source code on GitHub"
            aria-label="Source code on GitHub"
            className={iconButton}
          >
            <GitHubIcon />
          </a>
          <button
            onClick={() => setTheme(NEXT_THEME[theme])}
            title={`Theme: ${theme} (click to change)`}
            className={iconButton}
          >
            <ThemeIcon size={18} />
          </button>
        </div>
      </div>
    </header>
  )
}

export default Header
