import type { HNJob } from '../hn/types'

// "2026-12-02T15:01:00Z" -> "Dec 2"
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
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

export function roleLabel(job: HNJob): string {
  if (job.roles.length === 0) return 'Roles listed in the post'
  return job.roles.length > 1 ? `${job.roles[0]} +${job.roles.length - 1} more` : job.roles[0]
}

export function gmailComposeUrl(job: HNJob, email: string): string {
  const role = job.roles[0] ?? 'Software Engineer'
  const subject = `${role} at ${job.company} (via HN Who's Hiring)`
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(subject)}`
}

export const hostname = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
