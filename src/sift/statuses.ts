import type { JobStatus } from '../hn/filters'
import type { HNJob } from '../hn/types'
import { roleLabel } from './format'

// Where an application stands after you've sent it
export type Stage = 'applied' | 'replied' | 'interviewing' | 'offer' | 'rejected'

// Saved when you mark a job applied, so the tracker works without re-fetching HN (old threads drop off the month list)
export interface JobSnapshot {
  company: string | null
  role: string
  location: string | null
  salary: string | null
  email: string | null
  careerLink: string | null
  hnUrl: string
  postedAt: string
  month: string // e.g. "December 2026"
}

export interface StatusEntry {
  status: JobStatus
  at: string // when it was set (ISO) — empty for statuses carried over from before dates were tracked
  // Applied jobs only:
  job?: JobSnapshot
  stage?: Stage
  notes?: string
  // Outreach after applying: when you did it (ISO), missing if you haven't
  linkedinAt?: string
  followedUpAt?: string
}

export const FOLLOW_UP_AFTER_DAYS = 7
const DAY = 86_400_000

// No reply a week after applying, and you haven't followed up yet
export function needsFollowUp(entry: Pick<StatusEntry, 'at' | 'stage' | 'followedUpAt'>, now = Date.now()): boolean {
  if ((entry.stage ?? 'applied') !== 'applied' || entry.followedUpAt || !entry.at) return false
  return now - Date.parse(entry.at) >= FOLLOW_UP_AFTER_DAYS * DAY
}

// Anything the tracker would lose if this job stopped being Applied
export function hasTrackerWork(entry: StatusEntry | undefined): boolean {
  return entry?.status === 'applied' &&
    ((entry.stage ?? 'applied') !== 'applied' || !!entry.notes?.trim() || !!entry.linkedinAt || !!entry.followedUpAt)
}

export function snapshotOf(job: HNJob, month: string): JobSnapshot {
  return {
    company: job.company,
    role: job.roles.length > 1 ? job.roles.join(' · ') : roleLabel(job),
    location: job.location,
    salary: job.salary,
    email: job.emails[0] ?? null,
    careerLink: job.careerLink,
    hnUrl: job.hnUrl,
    postedAt: job.postedAt,
    month,
  }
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

// Undo for "Mark all seen": back to New, except jobs you've changed since (say, marked Applied)
export function undoMarkAllSeen(statuses: Record<number, StatusEntry>, ids: number[], at: string): Record<number, StatusEntry> {
  const restored = { ...statuses }
  for (const id of ids) {
    if (restored[id]?.status === 'seen' && restored[id].at === at) delete restored[id]
  }
  return restored
}
