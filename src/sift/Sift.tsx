import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCheck, Inbox, RotateCw } from 'lucide-react'
import { fetchLatest, fetchThreadJobs, loadedThread, preloadThreads } from '../hn/hnApi'
import type { ThreadJobs } from '../hn/hnApi'
import { DEFAULT_FILTERS, activeFilterCount, filterJobs, matchPattern, matchesView, sortJobs } from '../hn/filters'
import type { Filters, JobStatus, StatusView } from '../hn/filters'
import { useStoredState } from '../hn/useStoredState'
import type { HNJob, HNThread } from '../hn/types'
import { STATUS_KEY, hasTrackerWork, initialStatuses, previousVisit, snapshotOf, undoMarkAllSeen } from './statuses'
import type { StatusEntry } from './statuses'
import Header from './Header'
import Footer from './Footer'
import Toolbar, { ActiveFilters } from './Toolbar'
import JobGrid, { JobGridSkeleton } from './JobGrid'
import Drawer from './Drawer'
import JobDetail from './JobDetail'
import { muted, surface } from './ui'
import { NO_COMPANY, monthLabel, roleLabel } from './format'
import { fromQuery, toQuery } from './urlState'

const VIEWS: StatusView[] = ['New', 'Seen', 'Applied', 'Not interested', 'All']

const EMPTY_VIEW: Record<StatusView, [title: string, hint: string]> = {
  'New': ['You’re all caught up', 'New posts show up here as companies add them to the thread.'],
  'Seen': ['Nothing seen yet', 'Jobs you mark Seen (or s) wait here for a second look.'],
  'Applied': ['No applications here', 'Mark a job Applied (or a) and it shows up here and in the Tracker.'],
  'Not interested': ['Nothing hidden', 'Jobs you mark Not interested (or x) move here, out of your way.'],
  'All': ['Nothing here yet', 'Try another month or loosen your filters.'],
}

// Most loads finish well within this, so the page goes straight from blank to complete.
// Only a slow load shows the skeleton, so nobody stares at a blank page for long.
const SKELETON_AFTER_MS = 400

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)

function Sift() {
  const [threads, setThreads] = useState<HNThread[]>([])
  const [threadId, setThreadId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [jobs, setJobs] = useState<HNJob[]>([])
  const [loading, setLoading] = useState(true)
  const [slow, setSlow] = useState(false) // still loading after SKELETON_AFTER_MS
  const [switchingTo, setSwitchingTo] = useState<number | null>(null) // the month being loaded, shown in the dropdown right away
  const [error, setError] = useState('')
  const [failedThread, setFailedThread] = useState<number | null>(null) // the month that failed to load, for "Try again"
  const [firstLoadAttempt, setFirstLoadAttempt] = useState(0) // bumped by "Try again" when the first load failed
  // A shared link (?q=react&work=remote…) replaces the saved filters; the New / Applied tab stays the viewer's own
  const [fromUrl] = useState(() => fromQuery(window.location.search))
  const [search, setSearch] = useState(fromUrl?.search ?? '')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null) // highlighted card (click or j/k)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null)
  // Short message at the bottom, e.g. for shortcuts; some carry an action such as Undo
  const [hint, setHint] = useState<{ text: string; id: number; action?: { label: string; run: () => void } } | null>(null)
  const [filters, setFilters] = useStoredState<Filters>('hnFilters', DEFAULT_FILTERS, fromUrl ? saved => ({ ...saved, ...fromUrl.filters }) : undefined)
  const [statuses, setStatuses] = useStoredState<Record<number, StatusEntry>>(STATUS_KEY, initialStatuses())
  const [prevVisit] = useState(previousVisit)
  const searchRef = useRef<HTMLInputElement>(null)

  // Only the most recent request may update the page — switching months quickly
  // (or React running effects twice in dev) must not let an older response win
  const latestRequest = useRef(0)

  function showThread(thread: ThreadJobs) {
    setTitle(thread.title)
    setJobs(thread.jobs)
    setThreadId(thread.id)
    setSelectedId(null)
    setDrawerOpen(false)
  }

  function doneLoading() {
    setLoading(false)
    setSlow(false)
    setSwitchingTo(null)
  }

  useEffect(() => {
    if (!loading) return
    const timer = setTimeout(() => setSlow(true), SKELETON_AFTER_MS)
    return () => clearTimeout(timer)
  }, [loading])

  async function loadThread(id: number) {
    const request = ++latestRequest.current
    // Already loaded this visit (or preloaded): switch with no loading state
    const ready = loadedThread(id)
    if (ready) {
      setError('')
      doneLoading()
      return showThread(ready)
    }
    setLoading(true)
    setSwitchingTo(id)
    setError('')
    setFailedThread(null)
    try {
      const result = await fetchThreadJobs(id)
      if (request !== latestRequest.current) return
      showThread(result)
    } catch (e) {
      if (request !== latestRequest.current) return
      setError(e instanceof Error ? e.message : String(e))
      setFailedThread(id)
    } finally {
      if (request === latestRequest.current) doneLoading()
    }
  }

  // On open, load the month list and the latest "Who is hiring?" thread together
  useEffect(() => {
    let cancelled = false
    const request = ++latestRequest.current
    fetchLatest()
      .then(async ({ threads, thread }) => {
        if (cancelled || request !== latestRequest.current) return
        setThreads(threads)
        // A shared link to another month: load that one before showing anything (the latest if it fails)
        const linked = fromUrl?.threadId
        const shown = linked && linked !== thread?.id ? await fetchThreadJobs(linked).catch(() => thread) : thread
        if (cancelled || request !== latestRequest.current) return
        if (shown) showThread(shown)
        // Most people who switch months go back one or two, so have those ready — after the cards are on screen
        setTimeout(() => preloadThreads(threads.slice(1, 3).map(t => t.id)), 500)
      })
      .catch(e => {
        if (cancelled || request !== latestRequest.current) return
        setError(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (!cancelled && request === latestRequest.current) doneLoading()
      })
    return () => { cancelled = true }
  }, [fromUrl, firstLoadAttempt]) // runs once, and again on "Try again"

  // "Try again" repeats whatever failed: the first load, or the month that was being opened
  const canRetry = failedThread !== null || threadId === null
  function retry() {
    if (failedThread !== null) return loadThread(failedThread)
    setError('')
    setLoading(true)
    setFirstLoadAttempt(n => n + 1)
  }

  const month = title ? monthLabel(title) : ''

  // Applied jobs from before the tracker existed have no saved details yet — fill them in when their thread loads
  useEffect(() => {
    const missing = jobs.filter(job => statuses[job.id]?.status === 'applied' && !statuses[job.id].job)
    if (missing.length === 0) return
    setStatuses(prev => ({
      ...prev,
      ...Object.fromEntries(missing.map(job => [job.id, { ...prev[job.id], job: snapshotOf(job, month), stage: prev[job.id].stage ?? 'applied' }])),
    }))
  }, [jobs, statuses, month, setStatuses])

  const updateFilters = useCallback((patch: Partial<Filters>) => setFilters(prev => ({ ...prev, ...patch })), [setFilters])
  // Clears what narrows the list; the New/Applied tab and the sort order stay
  const clearFilters = () => setFilters(prev => ({ ...DEFAULT_FILTERS, view: prev.view, sort: prev.sort }))

  const matching = filterJobs(jobs, filters, search)
  const highlight = useMemo(() => matchPattern(filters, search), [filters, search])

  // Keep the address bar in sync, so copying it shares this exact search. replaceState, so Back isn't flooded.
  // The month is only included when it isn't the latest; before the first load, a linked month is kept.
  useEffect(() => {
    const thread = threadId === null ? fromUrl?.threadId ?? null : threadId !== threads[0]?.id ? threadId : null
    const url = `${window.location.pathname}${toQuery({ filters, search, threadId: thread })}`
    if (url !== `${window.location.pathname}${window.location.search}`) history.replaceState(history.state, '', url)
  }, [filters, search, threadId, threads, fromUrl])
  const shown = sortJobs(matching, filters.sort).filter(job => matchesView(statuses[job.id]?.status, filters.view))
  const viewCount = (view: StatusView) => matching.filter(job => matchesView(statuses[job.id]?.status, view)).length
  const isNew = (job: HNJob) => !!prevVisit && job.postedAt > prevVisit && !statuses[job.id]
  const newCount = matching.filter(isNew).length

  const selected = shown.find(job => job.id === selectedId)
  const selectedIndex = selected ? shown.indexOf(selected) : -1

  // j/k with nothing selected starts at the first card
  function move(step: number) {
    const next = selected ? shown[Math.min(Math.max(selectedIndex + step, 0), shown.length - 1)] : shown[0]
    if (next) setSelectedId(next.id)
  }

  function openJob(id: number) {
    setSelectedId(id)
    setDrawerOpen(true)
  }

  // Clicking the current status again clears it. If the job drops out of the current tab, select its neighbour.
  function toggleStatus(job: HNJob, status: JobStatus) {
    const entry = statuses[job.id]
    const current = entry?.status
    const next = current === status ? undefined : status
    // Leaving Applied drops the job from the Tracker, so don't throw away its stage, notes or outreach without asking
    if (next !== 'applied' && hasTrackerWork(entry) &&
      !window.confirm(`Remove ${job.company ?? 'this job'} from your Tracker? Its stage, notes and outreach will be deleted.`)) return
    if (job.id === selected?.id && !matchesView(next, filters.view)) {
      const neighbour = shown[selectedIndex + 1] ?? shown[selectedIndex - 1]
      setSelectedId(neighbour?.id ?? null)
      if (!neighbour) setDrawerOpen(false)
    }
    setStatuses(prev => {
      const updated = { ...prev }
      const at = new Date().toISOString()
      if (next === 'applied') updated[job.id] = { status: next, at, job: snapshotOf(job, month), stage: 'applied' }
      else if (next) updated[job.id] = { status: next, at }
      else delete updated[job.id]
      return updated
    })
  }

  // No "Are you sure?": a dialog on a button you use every visit gets clicked through. Undo fixes the real mistakes.
  function markAllSeen() {
    const now = new Date().toISOString()
    const ids = shown.map(job => job.id)
    setStatuses(prev => ({ ...prev, ...Object.fromEntries(ids.map(id => [id, { status: 'seen', at: now }])) }))
    showHint(`Marked ${ids.length} job${ids.length === 1 ? '' : 's'} seen`, {
      label: 'Undo',
      run: () => setStatuses(prev => undoMarkAllSeen(prev, ids, now)),
    }, 10_000)
  }

  async function copyEmail(email: string) {
    try {
      await navigator.clipboard.writeText(email)
      setCopiedEmail(email)
      setTimeout(() => setCopiedEmail(current => (current === email ? null : current)), 1500)
    } catch {
      setError('Couldn’t copy — your browser blocked clipboard access')
    }
  }

  const hintCount = useRef(0)
  function showHint(text: string, action?: { label: string; run: () => void }, ms = 2200) {
    const id = ++hintCount.current
    setHint({ text, id, action })
    setTimeout(() => setHint(current => (current?.id === id ? null : current)), ms)
  }

  // Keyboard shortcuts (ignored while typing in a field)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isTyping(e.target)) {
        // Esc leaves the search box (or any field), so the shortcuts work again
        if (e.key === 'Escape' && e.target instanceof HTMLElement) e.target.blur()
        return
      }
      // s / a / x / c act on the selected job; say so instead of silently doing nothing
      const needsJob = () => showHint('Pick a job first: press j or click a card')
      const actions: Record<string, () => void> = {
        j: () => move(1),
        ArrowDown: () => move(1),
        k: () => move(-1),
        ArrowUp: () => move(-1),
        '/': () => {
          if (!drawerOpen) return searchRef.current?.focus()
          // Close the drawer first; it hands focus back to the page as it closes, then search takes it
          setDrawerOpen(false)
          setTimeout(() => searchRef.current?.focus(), 0)
        },
        Escape: () => {
          if (filtersOpen) setFiltersOpen(false)
          else if (drawerOpen) setDrawerOpen(false)
          else setSelectedId(null)
        },
        ...(selected ? {
          s: () => toggleStatus(selected, 'seen'),
          a: () => toggleStatus(selected, 'applied'),
          x: () => toggleStatus(selected, 'not-interested'),
          c: () => selected.emails[0]
            ? copyEmail(selected.emails[0]).then(() => showHint(`Copied ${selected.emails[0]}`))
            : showHint('This post has no email address'),
        } : { s: needsJob, a: needsJob, x: needsJob, c: needsJob }),
      }
      const action = actions[e.key]
      if (action) {
        e.preventDefault()
        action()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // The month picked in the dropdown, while it loads. A pasted thread that isn't in the list has no name yet,
  // so the dropdown keeps showing the current one until it arrives.
  const switchingToListed = threads.find(t => t.id === switchingTo)

  const shownMonth = switchingToListed ? monthLabel(switchingToListed.title) : month

  const headline = loading
    ? threadId === null ? 'This month’s jobs' : switchingToListed ? `Jobs in ${monthLabel(switchingToListed.title)}` : 'Jobs in this thread'
    : newCount > 0
      ? `${newCount} new job${newCount === 1 ? '' : 's'} since your last visit`
      : activeFilterCount(filters) > 0 || search.trim()
        ? `${matching.length} job${matching.length === 1 ? ' matches' : 's match'} your filters`
        : `${matching.length} job${matching.length === 1 ? '' : 's'} ${threads[0]?.id === threadId ? 'this month' : `in ${month}`}`

  const detail = selected && (
    <JobDetail
      job={selected}
      status={statuses[selected.id]}
      copiedEmail={copiedEmail}
      highlight={highlight}
      onCopy={copyEmail}
      onToggleSeen={() => toggleStatus(selected, 'seen')}
      onToggleApplied={() => toggleStatus(selected, 'applied')}
      onToggleNotInterested={() => toggleStatus(selected, 'not-interested')}
      onClose={() => setDrawerOpen(false)}
    />
  )

  // First visit, first fraction of a second: just the top bar, then the whole page at once
  const waitingForFirstLoad = loading && threadId === null && !slow && !error

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <Header active="jobs" appliedCount={Object.values(statuses).filter(s => s.status === 'applied').length} />

      {!waitingForFirstLoad && <>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8 flex flex-col gap-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{headline}</h1>
            {/* One line for first-time visitors; the month and post count are in the toolbar and the tabs below */}
            <p className={`mt-1 text-sm ${muted}`}>
              Every post from Hacker News “Who is hiring?”{shownMonth ? `, ${shownMonth}` : ''}, as cards
            </p>
          </div>

          <Toolbar
            threads={threads}
            threadId={switchingToListed?.id ?? threadId}
            threadTitle={title}
            onLoadThread={loadThread}
            onError={setError}
            search={search}
            onSearch={setSearch}
            searchRef={searchRef}
            filters={filters}
            onFilters={updateFilters}
            onResetFilters={clearFilters}
            filtersOpen={filtersOpen}
            onFiltersOpen={setFiltersOpen}
          />
          <ActiveFilters filters={filters} onFilters={updateFilters} onClear={clearFilters} />

          {/* On error show only the message — the previous thread stays loaded and returns once it's cleared */}
          {error ? (
            <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
              <p className="flex-1 min-w-48">
                {/* The browser's own wording for a network failure ("Failed to fetch") means nothing to most people */}
                {/fetch|network/i.test(error) ? 'Couldn’t reach Hacker News. Check your connection.' : error}
                {canRetry && <span className="block text-xs opacity-80">Hacker News is sometimes slow; trying again usually works.</span>}
              </p>
              <div className="flex gap-2">
                {canRetry && (
                  <button onClick={retry} className="cursor-pointer inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700">
                    <RotateCw size={14} /> Try again
                  </button>
                )}
                {threadId !== null && (
                  <button onClick={() => { setError(''); setFailedThread(null) }} className="cursor-pointer h-8 px-3 rounded-lg border border-red-300 dark:border-red-500/40 text-sm font-medium hover:bg-red-100 dark:hover:bg-red-500/10">
                    Back to {month}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800">
                {/* Five tabs don't fit a phone: they scroll sideways instead of wrapping */}
                <div className="flex gap-6 overflow-x-auto max-w-full">
                  {VIEWS.map(view => (
                    <button
                      key={view}
                      onClick={() => updateFilters({ view })}
                      className={`cursor-pointer shrink-0 whitespace-nowrap -mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors ${
                        filters.view === view
                          ? 'border-brand'
                          : `border-transparent ${muted} hover:text-zinc-900 dark:hover:text-zinc-100`
                      }`}
                    >
                      {view}
                      {!loading && <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs">{viewCount(view)}</span>}
                    </button>
                  ))}
                </div>
                <div className={`flex items-center gap-4 pb-2.5 text-xs ${muted}`}>
                  {!loading && <span>{matching.length} of {jobs.length} posts match</span>}
                  {!loading && filters.view === 'New' && shown.length > 0 && (
                    <button onClick={markAllSeen} className="cursor-pointer flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100">
                      <CheckCheck size={14} /> Mark all {shown.length} seen
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                slow && <JobGridSkeleton />
              ) : shown.length === 0 ? (
                <div className={`${surface} rounded-xl p-10 flex flex-col items-center gap-2 text-center`}>
                  <Inbox size={28} className={muted} />
                  <p className="font-medium">{EMPTY_VIEW[filters.view][0]}</p>
                  <p className={`text-sm ${muted}`}>{EMPTY_VIEW[filters.view][1]}</p>
                </div>
              ) : (
                <JobGrid
                  jobs={shown}
                  selectedId={selected?.id}
                  isNew={isNew}
                  statusOf={job => statuses[job.id]?.status}
                  onOpen={openJob}
                  highlight={highlight}
                  onToggleStatus={toggleStatus}
                />
              )}
            </>
          )}
        </main>
        <Footer />
      </>}

      {hint && (
        <div role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100%-2rem)] flex items-center gap-3 rounded-full bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-sm text-white dark:text-zinc-900 shadow-lg">
          {hint.text}
          {hint.action && (
            <button
              onClick={() => { hint.action!.run(); setHint(null) }}
              className="cursor-pointer font-semibold text-brand-accent underline underline-offset-2 hover:no-underline"
            >
              {hint.action.label}
            </button>
          )}
        </div>
      )}

      <Drawer
        open={drawerOpen && !!selected}
        label={selected ? `${selected.company ?? NO_COMPANY}: ${roleLabel(selected)}` : 'Job details'}
        onClose={() => setDrawerOpen(false)}
        // Back to the card that's selected now (j / k may have moved on from the one that was opened)
        returnFocus={() => document.querySelector<HTMLElement>(`[data-job-id="${selected?.id}"]`)}
      >
        {detail}
      </Drawer>
    </div>
  )
}

export default Sift
