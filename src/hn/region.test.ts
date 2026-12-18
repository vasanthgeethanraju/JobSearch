import { describe, expect, it } from 'vitest'
import { inUnitedStates } from './region'
import type { HNJob } from './types'

const job = (header: string, remote = /remote/i.test(header)): HNJob => ({
  id: 1, author: '', postedAt: '', hnUrl: '', header, headerParts: [], company: null, roles: [],
  remote, onsite: false, hybrid: false, emails: [], links: [], careerLink: null, location: null,
  salary: null, tech: [], text: '', morePosts: [],
})

describe('inUnitedStates', () => {
  it('counts US cities, states and the country by name', () => {
    for (const header of [
      'Acme | Backend Engineer | San Francisco | Full-time',
      'Acme | Engineer | Austin, TX | Onsite',
      'Acme | SWE | NYC or Remote',
      'Acme | Engineer | REMOTE (US only)',
      'Acme | Engineer | Remote (United States, Canada)',
      'Acme | Engineer | Remote (US/Canada)',
      'Acme | Engineer | SF, CA / London, UK', // multi-city, one in the US
    ]) expect(inUnitedStates(job(header)), header).toBe(true)
  })

  it('counts remote jobs that name no place', () => {
    expect(inUnitedStates(job('Acme | Senior Engineer | REMOTE | Full-time'))).toBe(true)
  })

  it('leaves out jobs only elsewhere, onsite or remote', () => {
    for (const header of [
      'Acme | Engineer | London, UK | Onsite',
      'Acme | Engineer | REMOTE (EU only)',
      'Acme | Generative AI Engineer | REMOTE (India)',
      'ZYAKU LLC | Yerevan, Armenia | ONSITE',
      'Acme | Engineer | Berlin, DE', // DE is Delaware too
      'Acme | Engineer | Toronto, CA', // and CA is Canada's code
    ]) expect(inUnitedStates(job(header)), header).toBe(false)
  })

  it('does not read US dollars as the US', () => {
    expect(inUnitedStates(job('Stealth AI agents startup (Brazil) | Technical Co-Founder | REMOTE | Equity + R$ 30,000 (~US$ 5,280) prize'))).toBe(false)
  })

  it('does not read the word "us" as the US', () => {
    expect(inUnitedStates(job('Join us | Engineer | Paris', false))).toBe(false)
  })

  it('leaves out onsite jobs with no place it recognises', () => {
    expect(inUnitedStates(job('Acme | Engineer | Onsite', false))).toBe(false)
  })
})
