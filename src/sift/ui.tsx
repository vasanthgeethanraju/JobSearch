import type { ReactNode } from 'react'
import { splitByMatches } from '../hn/filters'

// Zinc neutrals + brand colors (see index.css), shared across the Sift components
export const surface = 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
export const muted = 'text-zinc-500 dark:text-zinc-400'
export const input = 'h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-brand focus:ring-2 focus:ring-brand/20'
export const primaryButton = 'cursor-pointer inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-brand text-brand-fg text-sm font-medium hover:bg-brand-hover transition-colors'
export const secondaryButton = 'cursor-pointer inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors'

export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center h-6 px-2 rounded-md bg-zinc-100 dark:bg-zinc-800 text-xs text-zinc-700 dark:text-zinc-300">
      {children}
    </span>
  )
}

export function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`cursor-pointer h-8 px-3 rounded-lg border text-sm transition-colors ${
        active
          ? 'bg-brand border-brand text-brand-fg'
          : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-500'
      }`}
    >
      {children}
    </button>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded border border-zinc-200 dark:border-zinc-700 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
      {children}
    </kbd>
  )
}

// Marks the words that made a job match the search, keywords or role filters
export function Highlight({ text, pattern }: { text: string; pattern: RegExp | null }) {
  return splitByMatches(text, pattern).map((part, i) =>
    part.match
      ? <mark key={i} className="rounded-sm bg-amber-200/80 dark:bg-amber-400/30 text-inherit">{part.text}</mark>
      : part.text,
  )
}
