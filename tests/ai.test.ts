import { describe, expect, it, vi } from 'vitest'
// Lives outside api/ because Vercel turns every file there into an endpoint
import { handleAi } from '../api/ai'
import { checkAdmin } from '../server/auth'
import { createGemini } from '../server/llm/gemini'
import { createFakeLLM } from '../server/llm/fake'
import { DEFAULT_GEMINI_MODEL, llmFromEnv } from '../server/llm'

const geminiAnswer = (text: string, status = 200) => new Response(JSON.stringify({
  candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }],
  usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 8 },
}), { status })
const geminiError = (status: number, message: string) => new Response(JSON.stringify({ error: { message } }), { status })

const request = (password?: string, body: unknown = { task: 'ping' }) => new Request('https://jobs.example/api/ai', {
  method: 'POST',
  headers: password === undefined ? {} : { Authorization: `Bearer ${password}` },
  body: JSON.stringify(body),
})

describe('Gemini client', () => {
  it('sends the prompt with the key in a header, and returns the text and token counts', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => geminiAnswer('Hello!'))
    const llm = createGemini({ apiKey: 'secret', model: 'gemini-test', fetch: fetchMock })
    expect(await llm.generate('Say hi')).toEqual({ text: 'Hello!', usage: { inputTokens: 12, outputTokens: 8 } })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent')
    expect(String(url)).not.toContain('secret') // never in the URL, where it would be logged
    expect((init!.headers as Record<string, string>)['x-goog-api-key']).toBe('secret')
    expect(JSON.parse(init!.body as string)).toEqual({ contents: [{ parts: [{ text: 'Say hi' }] }] })
  })

  it('waits and retries when Gemini is busy or rate-limited', async () => {
    const answers = [geminiError(429, 'Resource exhausted'), geminiError(503, 'Overloaded'), geminiAnswer('Finally')]
    const sleep = vi.fn(async () => {})
    const llm = createGemini({ apiKey: 'k', model: 'm', fetch: async () => answers.shift()!, sleep })
    expect((await llm.generate('x')).text).toBe('Finally')
    expect(sleep.mock.calls).toEqual([[1500], [3000]]) // waits longer each time
  })

  it('gives up after two retries and says it was the free-tier limit', async () => {
    const llm = createGemini({ apiKey: 'k', model: 'm', fetch: async () => geminiError(429, 'Resource exhausted'), sleep: async () => {} })
    await expect(llm.generate('x')).rejects.toThrow('Resource exhausted (free-tier limit reached; try again in a minute)')
  })

  it('does not retry a bad key', async () => {
    const fetchMock = vi.fn(async () => geminiError(400, 'API key not valid'))
    const llm = createGemini({ apiKey: 'wrong', model: 'm', fetch: fetchMock, sleep: async () => {} })
    await expect(llm.generate('x')).rejects.toThrow('API key not valid')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('treats an empty answer as a failure, with the reason', async () => {
    const blocked = new Response(JSON.stringify({ candidates: [{ finishReason: 'SAFETY' }] }))
    await expect(createGemini({ apiKey: 'k', model: 'm', fetch: async () => blocked }).generate('x')).rejects.toThrow('Gemini returned no text (SAFETY)')
  })

  it('reports a timeout in plain words', async () => {
    const fetchMock = async () => { throw new DOMException('timed out', 'TimeoutError') }
    await expect(createGemini({ apiKey: 'k', model: 'm', fetch: fetchMock }).generate('x')).rejects.toThrow("Gemini didn't answer within 30 s")
  })
})

describe('picking the model from settings', () => {
  it('uses the pinned free-tier model unless GEMINI_MODEL says otherwise', () => {
    expect(llmFromEnv({ GEMINI_API_KEY: 'k' })?.name).toBe(DEFAULT_GEMINI_MODEL)
    expect(llmFromEnv({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'gemini-other' })?.name).toBe('gemini-other')
  })

  it('has no model without a key', () => {
    expect(llmFromEnv({})).toBeNull()
  })
})

describe('admin password', () => {
  it('accepts only the exact password', () => {
    expect(checkAdmin(request('hunter2'), 'hunter2')).toBe('ok')
    expect(checkAdmin(request('hunter'), 'hunter2')).toBe('wrong-password')
    expect(checkAdmin(request(), 'hunter2')).toBe('wrong-password')
  })

  it('is locked when no password is set, rather than open to everyone', () => {
    expect(checkAdmin(request(''), undefined)).toBe('not-set-up')
    expect(checkAdmin(request(''), '')).toBe('not-set-up')
  })
})

describe('POST /api/ai', () => {
  it('ping: asks the model and reports the reply, model, time and tokens', async () => {
    const { llm, prompts } = createFakeLLM('Hello Vasanth! Always name the role.')
    const response = await handleAi(request('pw'), llm, 'pw')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toMatchObject({ reply: 'Hello Vasanth! Always name the role.', model: 'fake', usage: { outputTokens: 36 } })
    expect(prompts).toHaveLength(1)
  })

  it('never calls the model without the right password', async () => {
    const { llm, prompts } = createFakeLLM()
    expect((await handleAi(request('guess'), llm, 'pw')).status).toBe(401)
    expect((await handleAi(request('pw'), llm, undefined)).status).toBe(503)
    expect(prompts).toHaveLength(0)
  })

  it('says what is missing when the AI key is not set', async () => {
    const response = await handleAi(request('pw'), null, 'pw')
    expect(response.status).toBe(503)
    expect(((await response.json()) as { error: string }).error).toContain('GEMINI_API_KEY')
  })

  it('rejects unknown tasks', async () => {
    expect((await handleAi(request('pw', { task: 'delete-everything' }), createFakeLLM().llm, 'pw')).status).toBe(400)
  })

  it('passes on why the model failed', async () => {
    const llm = createGemini({ apiKey: 'k', model: 'm', fetch: async () => geminiError(400, 'API key not valid') })
    const response = await handleAi(request('pw'), llm, 'pw')
    expect(response.status).toBe(502)
    expect(((await response.json()) as { error: string }).error).toContain('API key not valid')
  })
})
