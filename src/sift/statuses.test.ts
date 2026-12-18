import { describe, expect, it } from 'vitest'
import { hasTrackerWork, needsFollowUp } from './statuses'

const now = Date.parse('2026-12-17T12:00:00Z')
const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString()

describe('needsFollowUp', () => {
  it('flags an application with no reply after a week', () => {
    expect(needsFollowUp({ at: daysAgo(7), stage: 'applied' }, now)).toBe(true)
    expect(needsFollowUp({ at: daysAgo(6), stage: 'applied' }, now)).toBe(false)
  })

  it('stops flagging once you have followed up', () => {
    expect(needsFollowUp({ at: daysAgo(10), stage: 'applied', followedUpAt: daysAgo(1) }, now)).toBe(false)
  })

  it('never flags one that heard back, or has no date', () => {
    expect(needsFollowUp({ at: daysAgo(30), stage: 'replied' }, now)).toBe(false)
    expect(needsFollowUp({ at: '', stage: 'applied' }, now)).toBe(false)
  })
})

describe('hasTrackerWork', () => {
  const applied = { status: 'applied' as const, at: daysAgo(3), stage: 'applied' as const }
  it('is false for a fresh application, so un-marking it does not ask', () => expect(hasTrackerWork(applied)).toBe(false))
  it('counts stage, notes and outreach as work worth keeping', () => {
    expect(hasTrackerWork({ ...applied, stage: 'interviewing' })).toBe(true)
    expect(hasTrackerWork({ ...applied, notes: 'Call Tue' })).toBe(true)
    expect(hasTrackerWork({ ...applied, linkedinAt: daysAgo(1) })).toBe(true)
    expect(hasTrackerWork({ ...applied, followedUpAt: daysAgo(1) })).toBe(true)
  })
  it('ignores jobs that are not applied', () => expect(hasTrackerWork({ status: 'seen', at: '' })).toBe(false))
})
