import type { JobStatus } from '../hn/filters'

export interface StatusEntry {
  status: JobStatus
  at: string // when it was set (ISO) — empty for statuses carried over from before dates were tracked
}

export const STATUS_KEY = 'sift:statuses'

// Before Sift, statuses were stored as { [id]: 'seen' | 'applied' } under "hnJobStatus"
export function initialStatuses(): Record<number, StatusEntry> {
  try {
    if (localStorage.getItem(STATUS_KEY)) return {}
    const legacy: Record<string, JobStatus> = JSON.parse(localStorage.getItem('hnJobStatus') ?? '{}')
    return Object.fromEntries(Object.entries(legacy).map(([id, status]) => [id, { status, at: '' }]))
  } catch {
    return {}
  }
}

// The baseline for "new since your last visit". Kept per browser tab, so reloading doesn't reset it.
export function previousVisit(): string | null {
  try {
    const fromThisTab = sessionStorage.getItem('sift:prevVisit')
    if (fromThisTab !== null) return fromThisTab || null
    const last = localStorage.getItem('sift:lastVisit') ?? ''
    sessionStorage.setItem('sift:prevVisit', last)
    localStorage.setItem('sift:lastVisit', new Date().toISOString())
    return last || null
  } catch {
    return null
  }
}
