// Vercel Function: GET /api/jobs[?thread=<id>]
//
// Loading straight from the HN Algolia API took 2–4.6 s: one request to find the latest "Who is hiring?"
// thread, then a second for its comments. This does both on the server and returns them in one response,
// cached on Vercel's CDN, so visitors get it from a nearby edge location instead of waiting on HN.
// Posts are parsed in the browser as before; this only fetches, trims and caches.

const ALGOLIA = 'https://hn.algolia.com/api/v1'

// Fresh for 15 minutes; after that the CDN keeps serving the old copy while it refreshes in the background.
// Posts trickle into a thread over the month, so 15 minutes stale is fine.
const CACHED = 'public, max-age=0, s-maxage=900, stale-while-revalidate=86400'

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
interface Item { type: string; author: string | null; title: string; children: ApiPost[] }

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

async function threadPosts(id: number): Promise<NonNullable<ApiResponse['thread']>> {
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
  return { id, title: data.title, posts }
}

const json = (body: unknown, status: number, cache: string) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': cache } })

export async function GET(request: Request): Promise<Response> {
  const param = new URL(request.url).searchParams.get('thread')
  if (param !== null && !/^\d{1,10}$/.test(param)) return json({ error: 'thread must be an HN item id' }, 400, 'no-store')

  try {
    if (param !== null) return json({ thread: await threadPosts(Number(param)) } satisfies ApiResponse, 200, CACHED)
    const threads = await hiringThreads()
    const thread = threads.length > 0 ? await threadPosts(threads[0].id) : null
    return json({ threads, thread } satisfies ApiResponse, 200, CACHED)
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 502
    const message = e instanceof Error ? e.message : String(e)
    // Never cache a failure, so the next visitor gets a fresh try
    return json({ error: message }, status, 'no-store')
  }
}
