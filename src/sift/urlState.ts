// Filters, search and month live in the URL too, so a search can be shared as a link:
//   /?q=react&email=1&role=frontend,backend&kw=typescript&work=remote&loc=us&sort=oldest&thread=123
// The New / Applied tab isn't included: that depends on the viewer's own history.
import { DEFAULT_FILTERS, ROLE_PRESETS } from '../hn/filters'
import type { Filters, Location, RolePreset, SortOrder, WorkType } from '../hn/filters'

export interface UrlState {
  filters: Omit<Filters, 'view'>
  search: string
  threadId: number | null
}

const SORTS: Record<string, SortOrder> = { oldest: 'Oldest', company: 'Company A–Z' }
const WORK_TYPES: Record<string, WorkType> = { remote: 'Remote', hybrid: 'Hybrid', onsite: 'Onsite' }
const LOCATIONS: Record<string, Location> = { us: 'United States' }
const PRESETS = Object.keys(ROLE_PRESETS) as RolePreset[]

// How a role looks in a link: "AI/ML" → "ai-ml", "Software Engineer" → "software-engineer"
const slug = (preset: RolePreset) => preset.toLowerCase().replace(/[^a-z0-9]+/g, '-')

const keyOf =<T extends string>(map: Record<string, T>, value: T) => Object.keys(map).find(key => map[key] === value)

// Only the parts that differ from "show everything", so a plain visit keeps a plain URL
export function toQuery({ filters, search, threadId }: UrlState): string {
  const params = new URLSearchParams()
  if (search.trim()) params.set('q', search.trim())
  if (filters.emailOnly) params.set('email', '1')
  if (filters.presets.length) params.set('role', filters.presets.map(slug).join(','))
  if (filters.keywords.trim()) params.set('kw', filters.keywords.trim())
  const work = keyOf(WORK_TYPES, filters.workType)
  if (work) params.set('work', work)
  const loc = keyOf(LOCATIONS, filters.location)
  if (loc) params.set('loc', loc)
  const sort = keyOf(SORTS, filters.sort)
  if (sort) params.set('sort', sort)
  if (threadId !== null) params.set('thread', String(threadId))
  const query = params.toString().replace(/%2C/g, ',') // keep "frontend,backend" readable
  return query ? `?${query}` : ''
}

// Null when the link has no filters in it, so the viewer's saved filters are used instead.
// Unknown values are ignored rather than trusted.
export function fromQuery(query: string): UrlState | null {
  const params = new URLSearchParams(query)
  const known = ['q', 'email', 'role', 'kw', 'work', 'loc', 'sort', 'thread']
  if (!known.some(key => params.has(key))) return null

  const roles = (params.get('role') ?? '').split(',').map(r => r.trim().toLowerCase())
  const thread = params.get('thread') ?? ''
  return {
    filters: {
      emailOnly: params.get('email') === '1',
      presets: PRESETS.filter(p => roles.includes(slug(p))),
      keywords: params.get('kw') ?? '',
      workType: WORK_TYPES[params.get('work') ?? ''] ?? DEFAULT_FILTERS.workType,
      location: LOCATIONS[params.get('loc') ?? ''] ?? DEFAULT_FILTERS.location,
      sort: SORTS[params.get('sort') ?? ''] ?? DEFAULT_FILTERS.sort,
    },
    search: params.get('q') ?? '',
    threadId: /^\d{1,10}$/.test(thread) ? Number(thread) : null,
  }
}
