import type { HNJob } from './types'
import { allText } from './duplicates'
import { inUnitedStates } from './region'

// Matched against the full post, since many headers don't name the role
export const ROLE_PRESETS = {
  // lookbehind skips hardware "RF front-end"
  'Frontend': /(?<!frequency |\brf )front[- ]?end|\breact\b|\bvue\b|angular|svelte|next\.?js|\bui engineer|web developer/i,
  'Full-stack': /full[- ]?stack/i,
  'Backend': /back[- ]?end|node\.?js|golang|django|\brails\b|\bjava\b|kotlin/i,
  // Not a bare "AI": most posts call the company "AI-powered", so that would match half the thread
  'AI/ML': /machine[- ]learning|\bml\b|\bmlops\b|\bllms?\b|deep learning|computer vision|\bnlp\b|\bai (?:engineer|researcher|scientist)|applied scientist|research engineer/i,
  'Software Engineer': /software (?:engineer|developer)|\bswe\b/i,
}

export type RolePreset = keyof typeof ROLE_PRESETS
export type WorkType = 'Any' | 'Remote' | 'Hybrid' | 'Onsite'
export type Location = 'Any' | 'United States'
export type StatusView = 'New' | 'Seen' | 'Applied' | 'Not interested' | 'All'
// seen: looked at it, maybe later. not-interested: never show it again (outside the All tab).
export type JobStatus = 'seen' | 'applied' | 'not-interested'
export type SortOrder = 'Newest' | 'Oldest' | 'Company A–Z'

export interface Filters {
  emailOnly: boolean
  presets: RolePreset[]
  keywords: string // comma-separated, e.g. "typescript, design systems"
  workType: WorkType
  location: Location
  view: StatusView
  sort: SortOrder
}

// New visitors see every post; the filters they pick are saved in their browser
export const DEFAULT_FILTERS: Filters = {
  emailOnly: false,
  presets: [],
  keywords: '',
  workType: 'Any',
  location: 'Any',
  view: 'New',
  sort: 'Newest',
}

// How many filters differ from "show everything" — for the Filters button badge
export function activeFilterCount(filters: Filters): number {
  return (filters.emailOnly ? 1 : 0) +
    filters.presets.length +
    (filters.keywords.trim() ? 1 : 0) +
    (filters.workType !== 'Any' ? 1 : 0) +
    (filters.location !== 'Any' ? 1 : 0)
}

export function matchedPresets(job: HNJob, presets: RolePreset[]): RolePreset[] {
  return presets.filter(p => ROLE_PRESETS[p].test(allText(job)))
}

export function parseKeywords(keywords: string): string[] {
  return keywords.split(',').map(k => k.trim().toLowerCase()).filter(Boolean)
}

// Presets and keywords are OR'ed together; with none selected every role matches
function matchesRole(job: HNJob, filters: Filters): boolean {
  const keywords = parseKeywords(filters.keywords)
  if (filters.presets.length === 0 && keywords.length === 0) return true
  const text = allText(job).toLowerCase()
  return matchedPresets(job, filters.presets).length > 0 || keywords.some(k => text.includes(k))
}

function matchesWorkType(job: HNJob, workType: WorkType): boolean {
  if (workType === 'Remote') return job.remote
  if (workType === 'Hybrid') return job.hybrid
  if (workType === 'Onsite') return job.onsite
  return true
}

export function matchesView(status: JobStatus | undefined, view: StatusView): boolean {
  if (view === 'New') return !status
  if (view === 'Seen') return status === 'seen'
  if (view === 'Applied') return status === 'applied'
  if (view === 'Not interested') return status === 'not-interested'
  return true
}

// Everything except the status view, so the view tabs can show their own counts
export function filterJobs(jobs: HNJob[], filters: Filters, search: string): HNJob[] {
  const query = search.trim().toLowerCase()
  return jobs.filter(job =>
    (!filters.emailOnly || job.emails.length > 0) &&
    matchesWorkType(job, filters.workType) &&
    (filters.location !== 'United States' || inUnitedStates(job)) &&
    matchesRole(job, filters) &&
    (!query || allText(job).toLowerCase().includes(query))
  )
}

export function sortJobs(jobs: HNJob[], sort: SortOrder): HNJob[] {
  const sorted = [...jobs]
  if (sort === 'Newest') sorted.sort((a, b) => b.postedAt.localeCompare(a.postedAt))
  if (sort === 'Oldest') sorted.sort((a, b) => a.postedAt.localeCompare(b.postedAt))
  // Posts without a company name go last
  if (sort === 'Company A–Z') sorted.sort((a, b) => (a.company === null ? 1 : 0) - (b.company === null ? 1 : 0) ||
    (a.company ?? '').localeCompare(b.company ?? '', undefined, { sensitivity: 'base' }))
  return sorted
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Everything that can make a post match — search, keywords and role presets — as one pattern,
// so the UI can highlight why each job is in the list. Null when nothing is being matched.
export function matchPattern(filters: Filters, search: string): RegExp | null {
  const parts = [
    ...[search.trim(), ...parseKeywords(filters.keywords)].filter(Boolean).map(escapeRegExp),
    ...filters.presets.map(p => `(?:${ROLE_PRESETS[p].source})`),
  ]
  return parts.length ? new RegExp(parts.join('|'), 'gi') : null
}

export interface Segment { text: string; match: boolean }

// Splits text into matched and unmatched pieces, for wrapping the matches in <mark>
export function splitByMatches(text: string, pattern: RegExp | null): Segment[] {
  if (!pattern) return [{ text, match: false }]
  const segments: Segment[] = []
  let last = 0
  for (const m of text.matchAll(pattern)) {
    if (!m[0]) continue
    if (m.index > last) segments.push({ text: text.slice(last, m.index), match: false })
    segments.push({ text: m[0], match: true })
    last = m.index + m[0].length
  }
  if (last < text.length) segments.push({ text: text.slice(last), match: false })
  return segments
}

// A short excerpt around the first match, for cards where the match is only in the post's body
export function snippetAround(text: string, pattern: RegExp | null, radius = 60): string | null {
  if (!pattern) return null
  const m = text.matchAll(pattern).next().value
  if (!m) return null
  const flat = (s: string) => s.replace(/\s+/g, ' ')
  const matchEnd = m.index + m[0].length
  let start = Math.max(0, m.index - radius)
  let end = Math.min(text.length, matchEnd + radius)
  // Don't cut words in half
  if (start > 0 && !/\s/.test(text[start - 1])) {
    const space = text.slice(start, m.index).search(/\s/)
    if (space >= 0) start += space + 1
  }
  if (end < text.length) {
    const space = text.slice(matchEnd, end).search(/\s\S*$/)
    if (space >= 0) end = matchEnd + space
  }
  return `${start > 0 ? '…' : ''}${flat(text.slice(start, end)).trim()}${end < text.length ? '…' : ''}`
}
