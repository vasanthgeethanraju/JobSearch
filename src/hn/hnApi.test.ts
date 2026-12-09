// @vitest-environment jsdom
// The app tries our cached endpoint first and falls back to HN, so the page loads either way
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchLatest, fetchThreadJobs, forgetLoadedThreads, loadedThread, parseThreadId, preloadThreads } from './hnApi'

const POST = { id: 1, author: 'acme', created_at: '2026-12-01', text: 'Acme | Frontend Engineer | Remote' }
const THREAD_ITEM = { type: 'story', title: 'Ask HN: Who is hiring? (December 2026)', children: [POST] }
const SEARCH = { hits: [{ objectID: '100', title: 'Ask HN: Who is hiring? (December 2026)', created_at: '2026-12-01' }] }

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const html = () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } })

function fakeFetch(routes: Record<string, () => Response>) {
  const fetchMock = vi.fn(async (url: string) => {
    const route = Object.entries(routes).find(([path]) => url.includes(path))?.[1]
    if (!route) throw new Error(`unexpected fetch ${url}`)
    return route()
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
const urls = (fetchMock: ReturnType<typeof fakeFetch>) => fetchMock.mock.calls.map(([url]) => url)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  forgetLoadedThreads()
})

describe('fetchLatest', () => {
  it('uses the cached endpoint: one request, no calls to HN', async () => {
    const fetchMock = fakeFetch({
      '/api/jobs': () => json({ threads: [{ id: 100, title: SEARCH.hits[0].title, createdAt: '2026-12-01' }], thread: { id: 100, title: SEARCH.hits[0].title, posts: [POST] } }),
    })
    const { threads, thread } = await fetchLatest()
    expect(urls(fetchMock)).toEqual(['/api/jobs'])
    expect(threads).toHaveLength(1)
    expect(thread?.jobs[0].company).toBe('Acme')
  })

  it('uses the request index.html started early, instead of asking again', async () => {
    const fetchMock = fakeFetch({})
    window.firstJobs = Promise.resolve(json({ threads: [], thread: { id: 100, title: SEARCH.hits[0].title, posts: [POST] } }))
    const { thread } = await fetchLatest()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(thread?.jobs[0].company).toBe('Acme')
    expect(window.firstJobs).toBeUndefined() // used once only
  })

  it('asks again if the early request failed', async () => {
    const fetchMock = fakeFetch({ '/api/jobs': () => json({ threads: [], thread: null }) })
    window.firstJobs = Promise.resolve(null)
    await fetchLatest()
    expect(urls(fetchMock)).toEqual(['/api/jobs'])
  })

  it('falls back to HN when the endpoint is missing (plain `vite` dev serves the app page instead)', async () => {
    const fetchMock = fakeFetch({ '/api/jobs': html, search_by_date: () => json(SEARCH), 'items/100': () => json(THREAD_ITEM) })
    const { thread } = await fetchLatest()
    expect(urls(fetchMock)).toHaveLength(3)
    expect(thread?.jobs[0].company).toBe('Acme')
  })

  it('falls back to HN when the endpoint fails', async () => {
    fakeFetch({ '/api/jobs': () => json({ error: 'HN returned 503' }, 502), search_by_date: () => json(SEARCH), 'items/100': () => json(THREAD_ITEM) })
    expect((await fetchLatest()).thread?.jobs).toHaveLength(1)
  })
})

describe('fetchThreadJobs', () => {
  it('falls back to HN for threads the endpoint does not serve', async () => {
    const fetchMock = fakeFetch({ '/api/jobs?thread=5': () => json({ error: 'not a hiring thread' }, 422), 'items/5': () => json(THREAD_ITEM) })
    expect((await fetchThreadJobs(5)).jobs).toHaveLength(1)
    expect(urls(fetchMock)).toEqual(['/api/jobs?thread=5', 'https://hn.algolia.com/api/v1/items/5'])
  })

  it('shows "no such thread" without asking HN a second time', async () => {
    const fetchMock = fakeFetch({ '/api/jobs?thread=7': () => json({ error: 'No HN thread with id 7' }, 404) })
    await expect(fetchThreadJobs(7)).rejects.toThrow('No HN thread with id 7')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('parseThreadId', () => {
  it.each([
    ['49922569', 49922569],
    ['https://news.ycombinator.com/item?id=49922569', 49922569],
    ['  item?id=49922569 ', 49922569],
    ['not a link', null],
  ])('%s → %s', (input, id) => expect(parseThreadId(input)).toBe(id))
})

describe('months already loaded this visit', () => {
  const thread5 = () => json({ thread: { id: 5, title: 'Ask HN: Who is hiring? (October 2026)', posts: [POST] } })

  it('switching back to a month makes no new request', async () => {
    const fetchMock = fakeFetch({ '/api/jobs?thread=5': thread5 })
    await fetchThreadJobs(5)
    await fetchThreadJobs(5)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(loadedThread(5)?.jobs).toHaveLength(1)
  })

  it('a preload and a click on the same month share one request', async () => {
    const fetchMock = fakeFetch({ '/api/jobs?thread=5': thread5 })
    preloadThreads([5])
    await fetchThreadJobs(5)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('the first load counts as loaded too', async () => {
    fakeFetch({ '/api/jobs': () => json({ threads: [], thread: { id: 100, title: 'Ask HN: Who is hiring? (December 2026)', posts: [POST] } }) })
    await fetchLatest()
    expect(loadedThread(100)).toBeDefined()
  })

  it('a failed preload is silent and does not stick: opening the month tries again', async () => {
    let fail = true
    const fetchMock = fakeFetch({
      '/api/jobs?thread=5': () => (fail ? json({ error: 'HN returned 503' }, 502) : thread5()),
      'items/5': () => (fail ? json({}, 503) : json(THREAD_ITEM)),
    })
    preloadThreads([5])
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(loadedThread(5)).toBeUndefined()
    fail = false
    expect((await fetchThreadJobs(5)).jobs).toHaveLength(1)
  })

  it('forgets a month after 15 minutes, so a tab left open picks up new posts', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const fetchMock = fakeFetch({ '/api/jobs?thread=5': thread5 })
    await fetchThreadJobs(5)
    vi.setSystemTime(Date.now() + 16 * 60_000)
    expect(loadedThread(5)).toBeUndefined()
    await fetchThreadJobs(5)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
