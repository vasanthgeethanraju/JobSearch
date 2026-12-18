import { describe, expect, it } from 'vitest'
import { hasTrackerWork, needsFollowUp, undoMarkAllSeen } from './statuses'
import type { StatusEntry } from './statuses'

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

describe('undoMarkAllSeen', () => {
  const batch = daysAgo(0)
  const statuses: Record<number, StatusEntry> = {
    1: { status: 'seen', at: batch },           // marked by the button
    2: { status: 'seen', at: batch },           // marked by the button
    3: { status: 'applied', at: batch },        // marked by the button, then applied to
    4: { status: 'seen', at: daysAgo(5) },      // seen last week, not part of this click
  }

  it('puts the batch back in New, keeps later changes and older statuses', () => {
    expect(undoMarkAllSeen(statuses, [1, 2, 3], batch)).toEqual({ 3: statuses[3], 4: statuses[4] })
  })

  it('does not change the object it was given', () => {
    undoMarkAllSeen(statuses, [1, 2], batch)
    expect(Object.keys(statuses)).toHaveLength(4)
  })
})
