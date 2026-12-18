import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { ROLE_PRESETS, activeFilterCount, parseKeywords } from '../hn/filters'
import type { Filters, Location, RolePreset, SortOrder, WorkType } from '../hn/filters'
import { parseThreadId } from '../hn/hnApi'
import type { HNThread } from '../hn/types'
import { Kbd, Toggle, input, muted, primaryButton, secondaryButton, surface } from './ui'
import { monthLabel } from './format'

const SORTS: SortOrder[] = ['Newest', 'Oldest', 'Company A–Z']
const WORK_TYPES: WorkType[] = ['Any', 'Remote', 'Hybrid', 'Onsite']
const LOCATIONS: Location[] = ['Any', 'United States']
const PASTE = 'paste'

interface Props {
  threads: HNThread[]
  threadId: number | null
  threadTitle: string
  onLoadThread: (id: number) => void
  onError: (message: string) => void
  search: string
  onSearch: (search: string) => void
  searchRef: RefObject<HTMLInputElement | null>
  filters: Filters
  onFilters: (patch: Partial<Filters>) => void
  onResetFilters: () => void
  filtersOpen: boolean
  onFiltersOpen: (open: boolean) => void
}

function Toolbar(props: Props) {
  const { threads, threadId, threadTitle, onLoadThread, onError, search, onSearch, searchRef, filters, onFilters, onResetFilters, filtersOpen, onFiltersOpen } = props
  const [pasting, setPasting] = useState(false)
  const [pasteInput, setPasteInput] = useState('')
  const filtersRef = useRef<HTMLDivElement>(null)
  const filterCount = activeFilterCount(filters)
  // A pasted thread that isn't one of the recent months still needs an option to show as selected
  const loadedIsListed = threads.some(t => t.id === threadId)

  // Close the filter popover on any click outside it
  useEffect(() => {
    if (!filtersOpen) return
    const close = (e: MouseEvent) => {
      if (!filtersRef.current?.contains(e.target as Node)) onFiltersOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [filtersOpen, onFiltersOpen])

  function submitPaste() {
    const id = parseThreadId(pasteInput)
    if (!id) return onError('That’s not an HN link or id — e.g. news.ycombinator.com/item?id=49922569')
    onLoadThread(id)
    setPasting(false)
    setPasteInput('')
  }

  function cancelPaste() {
    setPasting(false)
    setPasteInput('')
    onError('')
  }

  function togglePreset(preset: RolePreset) {
    onFilters({
      presets: filters.presets.includes(preset)
        ? filters.presets.filter(p => p !== preset)
        : [...filters.presets, preset],
    })
  }

  return (
    <div className="flex flex-wrap gap-2">
      {pasting ? (
        <div className="flex gap-2 w-full sm:w-auto sm:flex-1">
          <input
            autoFocus
            type="text"
            placeholder="Paste an HN thread link or id"
            value={pasteInput}
            onChange={e => setPasteInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') submitPaste()
              if (e.key === 'Escape') cancelPaste()
            }}
            className={`${input} flex-1 min-w-0`}
          />
          <button onClick={submitPaste} className={`${primaryButton} h-10`}>Load</button>
          <button onClick={cancelPaste} title="Cancel" className={`${secondaryButton} h-10`}><X size={16} /></button>
        </div>
      ) : (
        <select
          value={threadId ?? ''}
          onChange={e => e.target.value === PASTE ? setPasting(true) : onLoadThread(Number(e.target.value))}
          className={`${input} cursor-pointer w-full sm:w-44`}
        >
          {threadId === null && <option value="">This month</option>}
          {threadId !== null && !loadedIsListed && <option value={threadId}>{threadTitle}</option>}
          {threads.map(t => <option key={t.id} value={t.id}>{monthLabel(t.title)}</option>)}
          <option value={PASTE}>Paste a thread link…</option>
        </select>
      )}

      <label className="relative w-full sm:w-auto sm:flex-1 sm:min-w-48">
        <Search size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
        <input
          ref={searchRef}
          type="text"
          placeholder="Search jobs, tech, or company"
          value={search}
          onChange={e => onSearch(e.target.value)}
          onKeyDown={e => e.key === 'Escape' && e.currentTarget.blur()}
          className={`${input} w-full pl-9 pr-9`}
        />
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 hidden sm:block"><Kbd>/</Kbd></span>
      </label>

      <select
        value={filters.sort}
        onChange={e => onFilters({ sort: e.target.value as SortOrder })}
        className={`${input} cursor-pointer flex-1 sm:flex-none`}
      >
        {SORTS.map(sort => <option key={sort} value={sort}>{sort}</option>)}
      </select>

      <div ref={filtersRef} className="relative">
        <button
          onClick={() => onFiltersOpen(!filtersOpen)}
          className={`${secondaryButton} h-10 ${filtersOpen || filterCount > 0 ? 'border-brand text-brand-text' : ''}`}
        >
          <SlidersHorizontal size={16} />
          Filters
          {filterCount > 0 && (
            <span className="grid place-items-center min-w-5 h-5 px-1 rounded-full bg-brand text-brand-fg text-xs">{filterCount}</span>
          )}
        </button>

        {filtersOpen && (
          <div className={`${surface} absolute right-0 top-full mt-2 z-20 w-[min(22rem,calc(100vw-2rem))] rounded-xl shadow-lg p-4 flex flex-col gap-4`}>
            <section className="flex flex-col gap-2">
              <h3 className={`text-xs font-medium uppercase tracking-wide ${muted}`}>Apply by</h3>
              <div className="flex flex-wrap gap-2">
                <Toggle active={filters.emailOnly} onClick={() => onFilters({ emailOnly: !filters.emailOnly })}>
                  Email only
                </Toggle>
              </div>
            </section>

            <section className="flex flex-col gap-2">
              <h3 className={`text-xs font-medium uppercase tracking-wide ${muted}`}>Role</h3>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ROLE_PRESETS) as RolePreset[]).map(preset => (
                  <Toggle key={preset} active={filters.presets.includes(preset)} onClick={() => togglePreset(preset)}>
                    {preset}
                  </Toggle>
                ))}
              </div>
              <input
                type="text"
                placeholder="More keywords, comma-separated"
                value={filters.keywords}
                onChange={e => onFilters({ keywords: e.target.value })}
                className={input}
              />
            </section>

            <section className="flex flex-col gap-2">
              <h3 className={`text-xs font-medium uppercase tracking-wide ${muted}`}>Work type</h3>
              <div className="flex flex-wrap gap-2">
                {WORK_TYPES.map(type => (
                  <Toggle key={type} active={filters.workType === type} onClick={() => onFilters({ workType: type })}>
                    {type}
                  </Toggle>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-2">
              <h3 className={`text-xs font-medium uppercase tracking-wide ${muted}`}>Location</h3>
              <div className="flex flex-wrap gap-2">
                {LOCATIONS.map(location => (
                  <Toggle key={location} active={filters.location === location} onClick={() => onFilters({ location })}>
                    {location}
                  </Toggle>
                ))}
              </div>
              {filters.location === 'United States' && (
                <p className={`text-xs ${muted}`}>Includes remote jobs that don’t name a country.</p>
              )}
            </section>

            <div className="flex justify-between items-center pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <button
                onClick={onResetFilters}
                disabled={filterCount === 0}
                className={`cursor-pointer disabled:cursor-default disabled:opacity-40 text-sm ${muted} hover:text-zinc-900 dark:hover:text-zinc-100`}
              >
                Clear all
              </button>
              <button onClick={() => onFiltersOpen(false)} className={primaryButton}>Done</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// The active filters as removable chips, so "27 of 192 posts" explains itself without opening the popover
export function ActiveFilters({ filters, onFilters, onClear }: { filters: Filters; onFilters: (patch: Partial<Filters>) => void; onClear: () => void }) {
  const keywords = parseKeywords(filters.keywords)
  const chips: { label: string; remove: () => void }[] = [
    ...(filters.emailOnly ? [{ label: 'Email only', remove: () => onFilters({ emailOnly: false }) }] : []),
    ...filters.presets.map(preset => ({ label: preset, remove: () => onFilters({ presets: filters.presets.filter(p => p !== preset) }) })),
    ...keywords.map(keyword => ({
      label: `“${keyword}”`,
      remove: () => onFilters({ keywords: keywords.filter(k => k !== keyword).join(', ') }),
    })),
    ...(filters.workType !== 'Any' ? [{ label: filters.workType, remove: () => onFilters({ workType: 'Any' }) }] : []),
    ...(filters.location !== 'Any' ? [{ label: filters.location, remove: () => onFilters({ location: 'Any' }) }] : []),
  ]
  if (chips.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-2 -mt-1">
      {chips.map(chip => (
        <button
          key={chip.label}
          onClick={chip.remove}
          aria-label={`Remove filter: ${chip.label}`}
          className="cursor-pointer inline-flex items-center gap-1.5 h-7 pl-3 pr-2 rounded-full bg-brand-soft border border-brand-line text-brand-text text-sm hover:border-brand transition-colors"
        >
          {chip.label} <X size={14} />
        </button>
      ))}
      {chips.length > 1 && (
        <button onClick={onClear} className={`cursor-pointer px-1 text-sm ${muted} hover:text-zinc-900 dark:hover:text-zinc-100`}>
          Clear all
        </button>
      )}
    </div>
  )
}

export default Toolbar
