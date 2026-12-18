import { describe, expect, it } from 'vitest'
import { DEFAULT_FILTERS, activeFilterCount, filterJobs, matchPattern, matchedPresets, matchesView, snippetAround, sortJobs, splitByMatches } from './filters'
import type { Filters } from './filters'
import type { HNJob } from './types'

const job = (overrides: Partial<HNJob>): HNJob => ({
  id: 1, author: '', postedAt: '2026-12-01T00:00:00Z', hnUrl: '', header: '', headerParts: [],
  company: 'Acme', roles: [], remote: false, onsite: false, hybrid: false,
  emails: [], links: [], careerLink: null, location: null, salary: null, tech: [], text: '', morePosts: [],
  ...overrides,
})

const everything: Filters = { ...DEFAULT_FILTERS, emailOnly: false, presets: [], keywords: '', workType: 'Any' }

describe('role presets', () => {
  it('does not treat hardware "RF front-end" as a frontend job', () => {
    expect(matchedPresets(job({ text: 'RF front-end engineer for our radios' }), ['Frontend'])).toEqual([])
    expect(matchedPresets(job({ text: 'radio frequency front-end design' }), ['Frontend'])).toEqual([])
  })

  it('matches frontend and full-stack posts', () => {
    expect(matchedPresets(job({ text: 'Senior Front-end Engineer (React)' }), ['Frontend'])).toEqual(['Frontend'])
    expect(matchedPresets(job({ text: 'Fullstack developer' }), ['Frontend', 'Full-stack'])).toEqual(['Full-stack'])
  })

  it('matches AI/ML roles but not every "AI-powered" company', () => {
    for (const text of ['Machine Learning Engineer', 'ML Engineer (PyTorch)', 'Senior AI Engineer', 'LLM infra, MLOps', 'Applied Scientist, NLP'])
      expect(matchedPresets(job({ text }), ['AI/ML'])).toEqual(['AI/ML'])
    for (const text of ['AI-powered accounting for SMBs | Backend Engineer', 'We use AI to help nurses', 'HTML and email templates'])
      expect(matchedPresets(job({ text }), ['AI/ML'])).toEqual([])
  })

  it('matches software engineer / developer titles', () => {
    for (const text of ['Senior Software Engineer', 'Software Developer, Platform', 'SWE II'])
      expect(matchedPresets(job({ text }), ['Software Engineer'])).toEqual(['Software Engineer'])
    expect(matchedPresets(job({ text: 'Founding Engineer' }), ['Software Engineer'])).toEqual([])
  })
})

describe('filterJobs', () => {
  const jobs = [
    job({ id: 1, emails: ['a@x.com'], remote: true, text: 'React engineer' }),
    job({ id: 2, hybrid: true, text: 'Django backend' }),
    job({ id: 3, emails: ['c@x.com'], onsite: true, text: 'Embedded firmware, design systems' }),
  ]
  const ids = (filters: Partial<Filters>, search = '') => filterJobs(jobs, { ...everything, ...filters }, search).map(j => j.id)

  it('shows everything with no filters', () => expect(ids({})).toEqual([1, 2, 3]))
  it('email only', () => expect(ids({ emailOnly: true })).toEqual([1, 3]))
  it('work type', () => expect(ids({ workType: 'Hybrid' })).toEqual([2]))
  it('ORs presets and keywords together', () => expect(ids({ presets: ['Frontend'], keywords: 'design systems' })).toEqual([1, 3]))
  it('searches case-insensitively', () => expect(ids({}, '  DJANGO ')).toEqual([2]))
  it('starts new visitors with no filters', () => expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0))
  it('counts active filters for the badge', () =>
    expect(activeFilterCount({ ...DEFAULT_FILTERS, emailOnly: true, presets: ['Frontend', 'Full-stack'] })).toBe(3))
})

describe('sortJobs', () => {
  const jobs = [
    job({ id: 1, company: 'beta', postedAt: '2026-12-02' }),
    job({ id: 2, company: 'Alpha', postedAt: '2026-12-03' }),
    job({ id: 3, company: 'gamma', postedAt: '2026-12-01' }),
  ]

  it('newest first', () => expect(sortJobs(jobs, 'Newest').map(j => j.id)).toEqual([2, 1, 3]))
  it('oldest first', () => expect(sortJobs(jobs, 'Oldest').map(j => j.id)).toEqual([3, 1, 2]))
  it('company A–Z ignoring case', () => expect(sortJobs(jobs, 'Company A–Z').map(j => j.id)).toEqual([2, 1, 3]))
  it('does not reorder the original list', () => {
    sortJobs(jobs, 'Oldest')
    expect(jobs.map(j => j.id)).toEqual([1, 2, 3])
  })
})

describe('posts without a company name', () => {
  it('sort last in Company A–Z', () => {
    const jobs = [job({ id: 1, company: null }), job({ id: 2, company: 'Zed' }), job({ id: 3, company: 'acme' })]
    expect(sortJobs(jobs, 'Company A–Z').map(j => j.id)).toEqual([3, 2, 1])
  })
})

describe('highlighting why a job matched', () => {
  const filters = { ...DEFAULT_FILTERS, keywords: 'design systems', presets: ['Frontend' as const] }

  it('marks search terms, keywords and role presets', () => {
    const marked = splitByMatches('We use React and design systems. Search: GraphQL.', matchPattern(filters, 'graphql'))
      .filter(s => s.match).map(s => s.text)
    expect(marked).toEqual(['React', 'design systems', 'GraphQL'])
  })

  it('treats search text literally, not as a pattern', () => {
    expect(splitByMatches('C++ and C# roles', matchPattern(DEFAULT_FILTERS, 'c++')).filter(s => s.match).map(s => s.text)).toEqual(['C++'])
  })

  it('no pattern when nothing is being matched', () => {
    expect(matchPattern(DEFAULT_FILTERS, '  ')).toBeNull()
    expect(splitByMatches('text', null)).toEqual([{ text: 'text', match: false }])
  })

  it('excerpt around the first match, without cutting words', () => {
    const text = 'Acme | Engineer | NYC\n\nWe build tools for clinics. Our stack is mostly Elixir with a little Rust, and we deploy on Fly.'
    const snippet = snippetAround(text, matchPattern(DEFAULT_FILTERS, 'elixir'), 20)
    expect(snippet).toBe('…Our stack is mostly Elixir with a little…')
    expect(snippetAround(text, matchPattern(DEFAULT_FILTERS, 'haskell'))).toBeNull()
  })
})

describe('status tabs', () => {
  const statuses = [undefined, 'seen', 'applied', 'not-interested'] as const
  const tab = (view: Parameters<typeof matchesView>[1]) => statuses.filter(s => matchesView(s, view))

  it('New is only jobs you have not touched', () => expect(tab('New')).toEqual([undefined]))
  it('each status has its own tab', () => {
    expect(tab('Seen')).toEqual(['seen'])
    expect(tab('Applied')).toEqual(['applied'])
    expect(tab('Not interested')).toEqual(['not-interested'])
  })
  it('All shows everything', () => expect(tab('All')).toEqual(statuses))
})
