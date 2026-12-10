import { describe, expect, it } from 'vitest'
import { allText, mergeDuplicates } from './duplicates'
import type { HNJob } from './types'

const job = (id: number, overrides: Partial<HNJob>): HNJob => ({
  id, author: `user${id}`, postedAt: '2026-12-01T00:00:00Z', hnUrl: `https://news.ycombinator.com/item?id=${id}`, header: '', headerParts: [],
  company: 'Acme', roles: [], remote: false, onsite: false, hybrid: false,
  emails: [], links: [], careerLink: null, location: null, salary: null, tech: [], text: `post ${id}`, morePosts: [],
  ...overrides,
})

describe('companies that post more than once', () => {
  // Like Artificial Analysis in December 2026: two people, different roles
  const older = job(1, { company: 'Artificial Analysis', postedAt: '2026-12-02T10:00:00Z', roles: ['ML Engineer'], emails: ['a@aa.ai'], tech: ['Python'], salary: '$150K – $200K', text: 'ML role' })
  const newer = job(2, { company: 'Artificial analysis', postedAt: '2026-12-03T10:00:00Z', roles: ['Full Stack'], emails: ['b@aa.ai'], tech: ['React', 'Python'], remote: true, text: 'Full stack role' })
  const other = job(3, { company: 'Odoo' })

  it('shows one card per company: the newest post, with the older one attached', () => {
    const jobs = mergeDuplicates([older, other, newer])
    expect(jobs.map(j => j.id)).toEqual([3, 2])
    expect(jobs[1].roles).toEqual(['Full Stack'])
    expect(jobs[1].morePosts.map(p => p.id)).toEqual([1])
  })

  it('keeps every way to apply and everything filters look at', () => {
    const [merged] = mergeDuplicates([older, newer])
    expect(merged.emails).toEqual(['b@aa.ai', 'a@aa.ai'])
    expect(merged.tech).toEqual(['React', 'Python'])
    expect(merged.remote).toBe(true)
    expect(merged.salary).toBe('$150K – $200K') // the newer post has none
    expect(allText(merged)).toContain('ML role')
  })

  it('never merges posts that don\'t name the company', () => {
    expect(mergeDuplicates([job(1, { company: null }), job(2, { company: null })])).toHaveLength(2)
  })
})
