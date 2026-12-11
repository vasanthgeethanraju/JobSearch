import { describe, expect, it } from 'vitest'
import { sampleStatuses } from './sampleApplications'

describe('tracker sample data', () => {
  const now = Date.parse('2026-12-10T12:00:00Z')
  const apps = Object.values(sampleStatuses(now))

  it('shows every stage, and one application that needs a follow-up', () => {
    expect(new Set(apps.map(a => a.stage))).toEqual(new Set(['applied', 'replied', 'interviewing', 'offer', 'rejected']))
    const quiet = apps.filter(a => a.stage === 'applied' && now - Date.parse(a.at) >= 7 * 86_400_000)
    expect(quiet).toHaveLength(1)
  })

  it('never points at real companies or posts', () => {
    for (const app of apps) {
      expect(app.job!.email).toMatch(/\.example\.com$/)
      expect(app.job!.careerLink).toMatch(/^https:\/\/[a-z]+\.example\.com\//)
      expect(app.job!.hnUrl).toBe('')
    }
  })
})
