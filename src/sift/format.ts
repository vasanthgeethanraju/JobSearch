import type { HNJob } from '../hn/types'

// "2026-12-02T15:01:00Z" -> "Dec 2"
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

// Whole days between a date and now; null for unknown dates
export function daysSince(iso: string): number | null {
  if (!iso) return null
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
}

export function relativeDays(days: number): string {
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  return `${days} days ago`
}

// "Ask HN: Who is hiring? (October 2026)" -> "October 2026"
export const monthLabel = (title: string) => title.replace(/^Ask HN: Who is hiring\? \((.*)\)$/, '$1')

// "Remote · Hybrid", minus anything the location already says (e.g. location "REMOTE (US)")
export function workTypeLabel(job: HNJob): string {
  const location = job.location?.toLowerCase() ?? ''
  return [job.remote && 'Remote', job.hybrid && 'Hybrid', job.onsite && 'Onsite']
    .filter((t): t is string => !!t && !location.includes(t.toLowerCase()))
    .join(' · ')
}

// Said plainly when the post doesn't name it, rather than showing a guess
export const NO_COMPANY = 'Company not named'

export function roleLabel(job: HNJob): string {
  if (job.roles.length === 0) {
    const multiple = job.headerParts.some(part => /^(multiple|various|several|many|all) (roles|positions|openings)/i.test(part))
    return multiple ? 'Multiple roles' : 'Role not named'
  }
  return job.roles.length > 1 ? `${job.roles[0]} +${job.roles.length - 1} more` : job.roles[0]
}

// Card heading: company, then role. Without a company name, the role becomes the heading.
export function cardTitles(job: HNJob): { title: string; subtitle: string } {
  return job.company ? { title: job.company, subtitle: roleLabel(job) } : { title: roleLabel(job), subtitle: NO_COMPANY }
}

export function gmailComposeUrl(job: HNJob, email: string): string {
  const role = job.roles[0] ?? 'Software Engineer'
  const subject = `${role}${job.company ? ` at ${job.company}` : ''} (via HN Who's Hiring)`
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subject)}`
}

export const hostname = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
