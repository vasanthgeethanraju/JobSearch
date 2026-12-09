// @vitest-environment jsdom
// The app tries our cached endpoint first and falls back to HN, so the page loads either way
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchLatest, fetchThreadJobs, parseThreadId } from './hnApi'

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

afterEach(() => vi.unstubAllGlobals())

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
