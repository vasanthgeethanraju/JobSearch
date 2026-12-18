import { describe, expect, it } from 'vitest'
import { sampleStatuses } from './sampleApplications'
import { needsFollowUp } from './statuses'

describe('tracker sample data', () => {
  const now = Date.parse('2026-12-10T12:00:00Z')
  const apps = Object.values(sampleStatuses(now))

  it('shows every stage, and one application that needs a follow-up', () => {
    expect(new Set(apps.map(a => a.stage))).toEqual(new Set(['applied', 'replied', 'interviewing', 'offer', 'rejected']))
    expect(apps.filter(a => needsFollowUp(a, now)).map(a => a.job!.company)).toEqual(['Parcel & Pine'])
  })

  it('shows outreach: LinkedIn messages and a quiet application already followed up', () => {
    expect(apps.filter(a => a.linkedinAt).length).toBeGreaterThan(1)
    const followedUp = apps.find(a => a.job!.company === 'Northwind Relay')!
    expect(followedUp.followedUpAt).toBeTruthy()
    expect(needsFollowUp(followedUp, now)).toBe(false)
  })

  it('never points at real companies or posts', () => {
    for (const app of apps) {
      expect(app.job!.email).toMatch(/\.example\.com$/)
      expect(app.job!.careerLink).toMatch(/^https:\/\/[a-z]+\.example\.com\//)
      expect(app.job!.hnUrl).toBe('')
    }
  })
})
