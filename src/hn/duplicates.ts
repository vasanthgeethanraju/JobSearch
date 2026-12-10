import type { HNJob } from './types'

// Some companies post more than once in a thread, often two people from the same team with different roles.
// Each company gets one card: its newest post, with the others attached (shown in full in the drawer).
// Nothing is dropped — emails, links, tech and work types from every post are kept, so filters still find them.

const companyKey = (company: string) => company.toLowerCase().replace(/[^a-z0-9]/g, '')
const union = <T>(...lists: T[][]) => [...new Set(lists.flat())]

export function mergeDuplicates(jobs: HNJob[]): HNJob[] {
  const groups = new Map<string, HNJob[]>()
  for (const job of jobs) {
    if (!job.company) continue // can't tell who posted it, so never merged
    const key = companyKey(job.company)
    groups.set(key, [...(groups.get(key) ?? []), job])
  }

  const merged = new Map<number, HNJob>() // newest post id -> merged card
  const absorbed = new Set<number>()      // older post ids, now part of a card
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const byDate = [...group].sort((a, b) => b.postedAt.localeCompare(a.postedAt))
    const [newest, ...older] = byDate
    older.forEach(job => absorbed.add(job.id))
    merged.set(newest.id, {
      ...newest,
      remote: byDate.some(j => j.remote),
      onsite: byDate.some(j => j.onsite),
      hybrid: byDate.some(j => j.hybrid),
      emails: union(...byDate.map(j => j.emails)),
      links: union(...byDate.map(j => j.links)),
      tech: union(...byDate.map(j => j.tech)),
      careerLink: newest.careerLink ?? older.find(j => j.careerLink)?.careerLink ?? null,
      location: newest.location ?? older.find(j => j.location)?.location ?? null,
      salary: newest.salary ?? older.find(j => j.salary)?.salary ?? null,
      morePosts: older.map(({ id, author, postedAt, hnUrl, text }) => ({ id, author, postedAt, hnUrl, text })),
    })
  }

  return jobs.filter(job => !absorbed.has(job.id)).map(job => merged.get(job.id) ?? job)
}

// Everything a company wrote in this thread, for search and filters
export const allText = (job: HNJob) => [job.text, ...job.morePosts.map(p => p.text)].join('\n\n')
