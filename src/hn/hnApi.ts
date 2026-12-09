import { parseJob } from './parseJob'
import type { AlgoliaComment } from './parseJob'
import type { HNJob, HNThread } from './types'
import type { ApiResponse } from '../../api/jobs'

const ALGOLIA = 'https://hn.algolia.com/api/v1'

export interface ThreadJobs {
  id: number
  title: string
  jobs: HNJob[]
}

const parsePosts = (posts: AlgoliaComment[]) => posts.map(parseJob).filter((job): job is HNJob => job !== null)

class ThreadNotFound extends Error {}

// Fast path: our own endpoint (api/jobs.ts), cached on Vercel's CDN.
// Returns null when it isn't there (plain `vite` dev) or fails, so the caller can go to HN directly.
// A clear "no such thread" answer is passed on as an error instead, since HN would say the same.
async function fromCache(threadId?: number): Promise<ApiResponse | null> {
  try {
    const response = await fetch(threadId === undefined ? '/api/jobs' : `/api/jobs?thread=${threadId}`)
    const isJson = response.headers.get('content-type')?.includes('application/json')
    if (!isJson) return null
    const body = await response.json()
    if (response.status === 400 || response.status === 404) throw new ThreadNotFound(body.error)
    return response.ok ? body : null
  } catch (e) {
    if (e instanceof ThreadNotFound) throw e
    return null // offline, endpoint missing, or it failed: try HN directly
  }
}

// The "whoishiring" bot also posts "Who wants to be hired?" and "Freelancer?" threads
export async function fetchHiringThreads(): Promise<HNThread[]> {
  const response = await fetch(`${ALGOLIA}/search_by_date?tags=story,author_whoishiring&hitsPerPage=30`)
  if (!response.ok) throw new Error(`HN search failed (${response.status})`)
  const data = await response.json()
  return data.hits
    .filter((h: { title: string }) => h.title.startsWith('Ask HN: Who is hiring?'))
    .map((h: { objectID: string; title: string; created_at: string }) => ({
      id: Number(h.objectID),
      title: h.title,
      createdAt: h.created_at,
    }))
}

// Accepts "49922569" or "https://news.ycombinator.com/item?id=49922569"
export function parseThreadId(input: string): number | null {
  const match = input.trim().match(/(?:id=)?(\d+)\s*$/)
  return match ? Number(match[1]) : null
}

// One request returns the whole comment tree; only top-level comments are job posts
async function fetchThreadFromHN(threadId: number): Promise<ThreadJobs> {
  const response = await fetch(`${ALGOLIA}/items/${threadId}`)
  if (response.status === 404) throw new Error(`No HN thread with id ${threadId}`)
  if (!response.ok) throw new Error(`Couldn't load thread ${threadId} — HN returned ${response.status}`)
  const data = await response.json()
  if (data.type !== 'story') throw new Error(`HN item ${threadId} is a ${data.type}, not a thread`)
  return { id: threadId, title: data.title, jobs: parsePosts(data.children) }
}

export async function fetchThreadJobs(threadId: number): Promise<ThreadJobs> {
  const cached = await fromCache(threadId)
  if (cached?.thread) return { id: cached.thread.id, title: cached.thread.title, jobs: parsePosts(cached.thread.posts) }
  return fetchThreadFromHN(threadId)
}

// First load: the month list and the newest thread — one cached request instead of two in a row to HN
export async function fetchLatest(): Promise<{ threads: HNThread[]; thread: ThreadJobs | null }> {
  const cached = await fromCache()
  if (cached?.threads) {
    const thread = cached.thread && { id: cached.thread.id, title: cached.thread.title, jobs: parsePosts(cached.thread.posts) }
    return { threads: cached.threads, thread }
  }
  const threads = await fetchHiringThreads()
  return { threads, thread: threads.length > 0 ? await fetchThreadFromHN(threads[0].id) : null }
}
