import { describe, expect, it } from 'vitest'
import { DEFAULT_FILTERS } from '../hn/filters'
import { fromQuery, toQuery } from './urlState'

// Everything but the New / Applied tab, which links don't carry
const { emailOnly, presets, keywords, workType, location, sort } = DEFAULT_FILTERS
const defaults = { emailOnly, presets, keywords, workType, location, sort }

describe('filters in the URL', () => {
  it('a plain visit keeps a plain URL', () => {
    expect(toQuery({ filters: defaults, search: '', threadId: null })).toBe('')
    expect(fromQuery('')).toBeNull()
    expect(fromQuery('?utm_source=email')).toBeNull() // unrelated params don't wipe saved filters
  })

  it('round-trips every filter', () => {
    const state = {
      filters: { emailOnly: true, presets: ['Frontend', 'Backend'] as const, keywords: 'typescript, design systems', workType: 'Remote', location: 'United States', sort: 'Company A–Z' },
      search: 'react native',
      threadId: 46108941,
    } as const
    const query = toQuery({ ...state, filters: { ...state.filters, presets: [...state.filters.presets] } })
    expect(query).toBe('?q=react+native&email=1&role=frontend,backend&kw=typescript,+design+systems&work=remote&loc=us&sort=company&thread=46108941')
    expect(fromQuery(query)).toEqual({ ...state, filters: { ...state.filters, presets: ['Frontend', 'Backend'] } })
  })

  it('writes roles with spaces or slashes as readable link names', () => {
    const query = toQuery({ filters: { ...defaults, presets: ['AI/ML', 'Software Engineer', 'Full-stack'] }, search: '', threadId: null })
    expect(query).toBe('?role=ai-ml,software-engineer,full-stack')
    expect(fromQuery(query)?.filters.presets).toEqual(['Full-stack', 'AI/ML', 'Software Engineer'])
  })

  it('a link with some filters resets the rest to defaults', () => {
    expect(fromQuery('?work=remote')).toEqual({ filters: { ...defaults, workType: 'Remote' }, search: '', threadId: null })
  })

  it('ignores values it does not know', () => {
    const state = fromQuery('?role=frontend,<script>&work=mars&loc=narnia&sort=random&thread=12abc')
    expect(state?.filters.presets).toEqual(['Frontend'])
    expect(state?.filters.workType).toBe('Any')
    expect(state?.filters.location).toBe('Any')
    expect(state?.filters.sort).toBe('Newest')
    expect(state?.threadId).toBeNull()
  })
})
