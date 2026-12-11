import { afterEach, describe, expect, it, vi } from 'vitest'
// Lives outside api/ because Vercel turns every file there into an endpoint
import { GET, cacheFor, forgetThreadList } from '../api/jobs'
import type { ApiResponse } from '../api/jobs'

const THREADS = {
  hits: [
    { objectID: '200', title: 'Ask HN: Who wants to be hired? (December 2026)', created_at: '2026-12-01' },
    { objectID: '100', title: 'Ask HN: Who is hiring? (December 2026)', created_at: '2026-12-01' },
    { objectID: '90', title: 'Ask HN: Who is hiring? (November 2026)', created_at: '2026-11-02' },
  ],
}
const THREAD = {
  type: 'story', author: 'whoishiring', title: 'Ask HN: Who is hiring? (December 2026)', created_at: new Date().toISOString(),
  children: [
    { id: 1, author: 'acme', created_at: '2026-12-01', text: 'Acme | Engineer', points: null, children: [{ id: 11, text: 'a reply' }] },
    { id: 2, author: null, created_at: '2026-12-01', text: null, children: [] }, // deleted
  ],
}

// Stands in for HN: answers by URL, and records what was asked
function fakeHN(routes: Record<string, { status?: number; body?: unknown } | Error>) {
  const fetchMock = vi.fn(async (url: string) => {
    const route = Object.entries(routes).find(([path]) => url.includes(path))?.[1]
    if (!route) throw new Error(`unexpected fetch ${url}`)
    if (route instanceof Error) throw route
    return new Response(JSON.stringify(route.body ?? {}), { status: route.status ?? 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const get = async (query = '') => {
  const response = await GET(new Request(`https://jobs.example/api/jobs${query}`))
  const body = (await response.json()) as ApiResponse & { error?: string }
  return { status: response.status, cache: response.headers.get('cache-control'), body }
}

afterEach(() => {
  vi.unstubAllGlobals()
  forgetThreadList()
})

const LIST = { search_by_date: { body: THREADS } }

describe('GET /api/jobs', () => {
  it('returns the month list and the newest hiring thread in one response', async () => {
    fakeHN({ search_by_date: { body: THREADS }, 'items/100': { body: THREAD } })
    const { status, body } = await get()
    expect(status).toBe(200)
    expect(body.threads!.map(t => t.id)).toEqual([100, 90]) // "Who wants to be hired?" left out
    expect(body.thread!.id).toBe(100)
  })

  it('keeps only top-level posts with text, and only the fields the parser reads', async () => {
    fakeHN({ search_by_date: { body: THREADS }, 'items/100': { body: THREAD } })
    const { body } = await get()
    expect(body.thread!.posts).toEqual([{ id: 1, author: 'acme', created_at: '2026-12-01', text: 'Acme | Engineer' }])
  })

  it('lets the CDN cache successes and serve stale copies while refreshing', async () => {
    fakeHN({ search_by_date: { body: THREADS }, 'items/100': { body: THREAD } })
    expect((await get()).cache).toBe('public, max-age=0, s-maxage=900, stale-while-revalidate=86400')
  })

  it('loads one thread by id, without the month list', async () => {
    fakeHN({ ...LIST, 'items/90': { body: { ...THREAD, title: 'Ask HN: Who is hiring? (November 2026)' } } })
    const { body } = await get('?thread=90')
    expect(body.threads).toBeUndefined()
    expect(body.thread!.title).toContain('November')
  })

  it('rejects ids that are not numbers before calling HN', async () => {
    const hn = fakeHN({})
    expect(await get('?thread=abc')).toMatchObject({ status: 400, cache: 'public, max-age=0, s-maxage=3600' })
    expect(hn).not.toHaveBeenCalled()
  })

  it('turns away ids that are not in the month list, without fetching them', async () => {
    const hn = fakeHN(LIST)
    expect(await get('?thread=123456')).toMatchObject({ status: 422, cache: 'public, max-age=0, s-maxage=3600' })
    expect(await get('?thread=200')).toMatchObject({ status: 422 }) // "Who wants to be hired?" isn't in the list
    expect(hn.mock.calls.map(([url]) => url).filter(url => url.includes('items/'))).toEqual([])
  })

  it('checks ids against a month list kept in memory, so made-up ids cost no HN calls', async () => {
    const hn = fakeHN(LIST)
    for (const id of [1, 2, 3, 4, 5]) await get(`?thread=${id}`)
    expect(hn).toHaveBeenCalledTimes(1) // one list lookup, then memory
  })

  it('still checks the thread itself, so it is not a general HN proxy', async () => {
    fakeHN({ ...LIST, 'items/90': { body: { ...THREAD, author: 'someone' } } })
    expect((await get('?thread=90')).status).toBe(422)
  })

  it('passes on "no such thread"', async () => {
    fakeHN({ ...LIST, 'items/90': { status: 404 } })
    expect(await get('?thread=90')).toMatchObject({ status: 404, body: { error: 'No HN thread with id 90' } })
  })

  it('gives up on HN after 8 seconds instead of hanging', async () => {
    fakeHN({ search_by_date: new DOMException('timed out', 'TimeoutError') })
    expect(await get()).toMatchObject({ status: 504, cache: 'no-store', body: { error: "HN didn't answer within 8 s" } })
  })

  it('never caches a failure', async () => {
    fakeHN({ search_by_date: { status: 503 } })
    expect(await get()).toMatchObject({ status: 502, cache: 'no-store' })
    fakeHN({ search_by_date: new Error('network down') })
    expect(await get()).toMatchObject({ status: 502, cache: 'no-store', body: { error: 'network down' } })
  })
})

describe('how long the CDN keeps a thread', () => {
  const day = 86_400_000
  const now = Date.parse('2026-12-08T12:00:00Z')

  it('15 minutes for the current month, which still gets new posts', () => {
    expect(cacheFor('2026-12-01T16:00:00Z', now)).toContain('s-maxage=900')
  })

  it('a day for past months, which barely change', () => {
    expect(cacheFor(new Date(now - 40 * day).toISOString(), now)).toContain('s-maxage=86400')
  })

  it('applies to threads asked for by id', async () => {
    fakeHN({ ...LIST, 'items/90': { body: { ...THREAD, created_at: '2026-10-01T15:00:00Z' } } })
    expect((await get('?thread=90')).cache).toContain('s-maxage=86400')
  })

  it('does not send created dates to the browser', async () => {
    fakeHN({ ...LIST, 'items/90': { body: THREAD } })
    expect(Object.keys((await get('?thread=90')).body.thread!)).toEqual(['id', 'title', 'posts'])
  })
})
