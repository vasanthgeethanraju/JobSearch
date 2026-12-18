import type { JobSnapshot, Stage, StatusEntry } from './statuses'

// A made-up job search a few weeks in, so visitors can try the tracker without applying to anything.
// Company names are fictional, emails use example.com, and none of it is ever saved.

const DAY = 86_400_000

interface Sample {
  company: string
  role: string
  location: string
  salary: string | null
  daysAgo: number
  stage: Stage
  notes: string
  month: string
  linkedinDaysAgo?: number // when you messaged someone there on LinkedIn
  followUpDaysAgo?: number // when you sent a follow-up email
}

const SAMPLES: Sample[] = [
  { company: 'Lumen Ledger', role: 'Senior Frontend Engineer', location: 'Remote (US)', salary: '$170K – $210K', daysAgo: 2, stage: 'applied', notes: '', month: 'December 2026', linkedinDaysAgo: 1 },
  { company: 'Harborline', role: 'Full-stack Engineer (React / Node)', location: 'New York, NY (Hybrid)', salary: '$160K – $190K', daysAgo: 5, stage: 'replied', notes: 'Founder replied the same day and asked for a portfolio link. Sent it.', month: 'December 2026' },
  { company: 'Fieldnote AI', role: 'Product Engineer', location: 'San Francisco, CA', salary: '$180K – $220K + equity', daysAgo: 9, stage: 'interviewing', notes: 'Recruiter screen done. Technical interview Thursday 2pm: pair on a small React feature.', month: 'December 2026', linkedinDaysAgo: 8 },
  { company: 'Parcel & Pine', role: 'Frontend Engineer', location: 'Remote (EU / US overlap)', salary: null, daysAgo: 10, stage: 'applied', notes: '', month: 'November 2026' },
  { company: 'Quarry Labs', role: 'Founding Engineer', location: 'Austin, TX', salary: '$150K – $175K + equity', daysAgo: 18, stage: 'offer', notes: 'Offer received. Asked for a week to decide.', month: 'November 2026' },
  { company: 'Northwind Relay', role: 'Software Engineer, Platform', location: 'Remote (US)', salary: '$150K – $180K', daysAgo: 14, stage: 'applied', notes: 'No reply yet. Followed up with a short note and a link to the project.', month: 'November 2026', linkedinDaysAgo: 13, followUpDaysAgo: 6 },
  { company: 'Stackwise', role: 'UI Engineer, Design Systems', location: 'Remote', salary: '$140K – $165K', daysAgo: 24, stage: 'rejected', notes: 'Polite no after the take-home. They went with someone more senior in accessibility.', month: 'November 2026', linkedinDaysAgo: 23, followUpDaysAgo: 16 },
]

export function sampleStatuses(now = Date.now()): Record<number, StatusEntry> {
  return Object.fromEntries(SAMPLES.map((s, i) => {
    const at = new Date(now - s.daysAgo * DAY).toISOString()
    const daysAgo = (days?: number) => days === undefined ? undefined : new Date(now - days * DAY).toISOString()
    const slug = s.company.toLowerCase().replace(/[^a-z]+/g, '')
    const job: JobSnapshot = {
      company: s.company,
      role: s.role,
      location: s.location,
      salary: s.salary,
      email: `jobs@${slug}.example.com`,
      careerLink: `https://${slug}.example.com/careers`,
      hnUrl: '', // no real HN post behind these
      postedAt: new Date(now - (s.daysAgo + 1) * DAY).toISOString(),
      month: s.month,
    }
    return [i + 1, {
      status: 'applied', at, job, stage: s.stage, notes: s.notes,
      linkedinAt: daysAgo(s.linkedinDaysAgo), followedUpAt: daysAgo(s.followUpDaysAgo),
    }]
  }))
}
