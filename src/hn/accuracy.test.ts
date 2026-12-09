// @vitest-environment jsdom
// Extraction accuracy: the parser vs. hand-checked answers for 33 real posts.
// Coverage ("found a location in 88% of posts") only says something came back; this checks it's right.
import { describe, expect, it } from 'vitest'
import { parseJob } from './parseJob'
import { posts } from './__fixtures__/december-2026.posts'
import { labels } from './__fixtures__/december-2026.labels'
import type { Label } from './__fixtures__/december-2026.labels'
import type { HNJob } from './types'

type Field = 'isJob' | 'company' | 'emails' | 'location' | 'salary' | 'remote'

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.includes(x))

function isCorrect(field: Field, job: HNJob | null, label: Label): boolean {
  if (field === 'isJob') return (job !== null) === label.isJob
  if (!job) return false
  switch (field) {
    case 'company': return job.company?.toLowerCase() === label.company?.toLowerCase()
    case 'emails': return sameSet(job.emails, label.emails!)
    case 'location': return label.location === null
      ? job.location === null
      : (job.location ?? '').toLowerCase().includes(label.location!.toLowerCase())
    case 'salary': return job.salary === label.salary
    case 'remote': return job.remote === label.remote
  }
}

const FIELDS: Field[] = ['isJob', 'company', 'emails', 'location', 'salary', 'remote']

function score() {
  const parsed = new Map(posts.map(post => [post.id, parseJob(post)]))
  return FIELDS.map(field => {
    // Field checks only apply to real job posts; "isJob" covers every post
    const scored = labels.filter(label => field === 'isJob' || label.isJob)
    const misses = scored.filter(label => !isCorrect(field, parsed.get(label.id) ?? null, label))
    return {
      field,
      correct: scored.length - misses.length,
      total: scored.length,
      misses: misses.map(label => {
        const job = parsed.get(label.id)
        const got = field === 'isJob' ? job !== null : job?.[field as keyof HNJob]
        return `${label.company ?? label.id}: got ${JSON.stringify(got)}`
      }),
    }
  })
}

// Lowest acceptable correct counts — raise them when the parser improves, so it can't quietly get worse
const MINIMUM: Record<Field, number> = {
  isJob: 33,
  company: 32,
  emails: 31,
  location: 31,
  salary: 31,
  remote: 32,
}

describe('extraction accuracy on 33 hand-checked December 2026 posts', () => {
  it('labels every fixture post exactly once', () => {
    expect(labels.map(l => l.id).sort()).toEqual(posts.map(p => p.id).sort())
  })

  const results = score()

  it('prints the accuracy table', () => {
    console.log('\nField     Correct')
    for (const r of results) {
      console.log(`${r.field.padEnd(9)} ${r.correct}/${r.total} (${Math.round((100 * r.correct) / r.total)}%)`)
      for (const miss of r.misses) console.log(`            ✗ ${miss}`)
    }
  })

  for (const r of results) {
    it(`${r.field}: at least ${MINIMUM[r.field]} correct`, () => {
      expect(r.correct).toBeGreaterThanOrEqual(MINIMUM[r.field])
    })
  }
})
