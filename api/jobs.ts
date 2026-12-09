// Vercel Function: GET /api/jobs[?thread=<id>]
//
// Loading straight from the HN Algolia API took 2–4.6 s: one request to find the latest "Who is hiring?"
// thread, then a second for its comments. This does both on the server and returns them in one response,
// cached on Vercel's CDN, so visitors get it from a nearby edge location instead of waiting on HN.
// Posts are parsed in the browser as before; this only fetches, trims and caches.

const ALGOLIA = 'https://hn.algolia.com/api/v1'

// The current month: fresh for 15 minutes, then the CDN keeps serving the old copy while it refreshes
// in the background. Posts trickle into a thread over the month, so 15 minutes stale is fine.
const CACHED = 'public, max-age=0, s-maxage=900, stale-while-revalidate=86400'
// Past months barely change once the next thread is up, so the CDN keeps them for a day
// (and serves them for a week while refreshing). Fewer visitors ever wait on HN for an older month.
const CACHED_PAST = 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800'

// Threads go up on the 1st of each month, so one older than this has been replaced by a newer one
const PAST_AFTER_DAYS = 35
export const cacheFor = (threadCreatedAt: string, now = Date.now()) =>
  now - Date.parse(threadCreatedAt) > PAST_AFTER_DAYS * 86_400_000 ? CACHED_PAST : CACHED

export interface ApiThread {
  id: number
  title: string
  createdAt: string
}

// Only what the parser reads from each top-level comment; replies are dropped
export interface ApiPost {
  id: number
  author: string | null
  created_at: string
  text: string | null
}

export interface ApiResponse {
  threads?: ApiThread[] // only when no thread was asked for, i.e. on first load
  thread: { id: number; title: string; posts: ApiPost[] } | null
}

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// The parts of HN Algolia's responses that we read
interface SearchResult { hits: { objectID: string; title: string; created_at: string }[] }
interface Item { type: string; author: string | null; title: string; created_at: string; children: ApiPost[] }

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (response.status === 404) throw new HttpError(404, 'Not found')
  if (!response.ok) throw new HttpError(502, `HN returned ${response.status}`)
  return response.json() as Promise<T>
}

// The "whoishiring" bot also posts "Who wants to be hired?" and "Freelancer?" threads
const isHiringThread = (title: string) => title.startsWith('Ask HN: Who is hiring?')

async function hiringThreads(): Promise<ApiThread[]> {
  const data = await getJson<SearchResult>(`${ALGOLIA}/search_by_date?tags=story,author_whoishiring&hitsPerPage=30`)
  return data.hits
    .filter(hit => isHiringThread(hit.title))
    .map(hit => ({
      id: Number(hit.objectID),
      title: hit.title,
      createdAt: hit.created_at,
    }))
}

async function threadPosts(id: number): Promise<NonNullable<ApiResponse['thread']> & { createdAt: string }> {
  const data = await getJson<Item>(`${ALGOLIA}/items/${id}`).catch(e => {
    throw e instanceof HttpError && e.status === 404 ? new HttpError(404, `No HN thread with id ${id}`) : e
  })
  if (data.type !== 'story') throw new HttpError(400, `HN item ${id} is a ${data.type}, not a thread`)
  // Only the monthly hiring threads, so this isn't a general-purpose HN proxy.
  // Other pasted threads still work: the app falls back to loading them straight from HN.
  if (data.author !== 'whoishiring' || !isHiringThread(data.title)) throw new HttpError(422, `HN item ${id} isn't a "Who is hiring?" thread`)
  const posts = data.children
    .filter(child => child.text)
    .map(({ id, author, created_at, text }) => ({ id, author, created_at, text }))
  return { id, title: data.title, posts, createdAt: data.created_at }
}

const json = (body: unknown, status: number, cache: string) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': cache } })

export async function GET(request: Request): Promise<Response> {
  const param = new URL(request.url).searchParams.get('thread')
  if (param !== null && !/^\d{1,10}$/.test(param)) return json({ error: 'thread must be an HN item id' }, 400, 'no-store')

  try {
    if (param !== null) {
      const { createdAt, ...thread } = await threadPosts(Number(param))
      return json({ thread } satisfies ApiResponse, 200, cacheFor(createdAt))
    }
    const threads = await hiringThreads()
    const latest = threads.length > 0 ? await threadPosts(threads[0].id) : null
    const thread = latest && { id: latest.id, title: latest.title, posts: latest.posts }
    return json({ threads, thread } satisfies ApiResponse, 200, CACHED)
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 502
    const message = e instanceof Error ? e.message : String(e)
    // Never cache a failure, so the next visitor gets a fresh try
    return json({ error: message }, status, 'no-store')
  }
}
