// Google Gemini over plain HTTP. An "API call" is just a URL, a POST, a few headers and a JSON body,
// with JSON back; SDKs only wrap this. Same design as the Go client in jobs-followup-agent.
import { LLMError } from './types'
import type { LLM, LLMResult } from './types'

const API = 'https://generativelanguage.googleapis.com/v1beta/models'
const TIMEOUT_MS = 30_000
const RETRIES = 2 // after the first try, for "busy" answers only
const RETRY_AFTER_MS = 1500 // doubles each time

// The parts of Gemini's response that we read
interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number }
  error?: { message?: string }
}

interface Options {
  apiKey: string
  model: string
  fetch?: typeof fetch // tests pass a fake
  sleep?: (ms: number) => Promise<void> // tests skip the waiting
}

export function createGemini({ apiKey, model, fetch: fetchFn = fetch, sleep = ms => new Promise(r => setTimeout(r, ms)) }: Options): LLM {
  async function call(prompt: string): Promise<Response> {
    try {
      return await fetchFn(`${API}/${model}:generateContent`, {
        method: 'POST',
        // The key goes in a header, not the URL, so it doesn't end up in logs
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        // Always time out outbound requests; the default is to wait forever
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch (e) {
      const timedOut = e instanceof DOMException && e.name === 'TimeoutError'
      throw new LLMError(timedOut ? `Gemini didn't answer within ${TIMEOUT_MS / 1000} s` : `Couldn't reach Gemini: ${e instanceof Error ? e.message : e}`)
    }
  }

  return {
    name: model,
    async generate(prompt: string): Promise<LLMResult> {
      let response = await call(prompt)
      // 429 = too many requests (free-tier limit per minute), 503 = overloaded: wait and try again
      for (let attempt = 0; attempt < RETRIES && (response.status === 429 || response.status === 503); attempt++) {
        await sleep(RETRY_AFTER_MS * 2 ** attempt)
        response = await call(prompt)
      }

      const body = (await response.json().catch(() => ({}))) as GeminiResponse
      if (!response.ok) {
        const reason = body.error?.message ?? `HTTP ${response.status}`
        const hint = response.status === 429 ? ' (free-tier limit reached; try again in a minute)' : ''
        throw new LLMError(`Gemini refused the request: ${reason}${hint}`, response.status)
      }

      const candidate = body.candidates?.[0]
      const text = candidate?.content?.parts?.map(p => p.text ?? '').join('').trim() ?? ''
      // An empty answer usually means the reply was blocked (finishReason "SAFETY") or cut off
      if (!text) throw new LLMError(`Gemini returned no text${candidate?.finishReason ? ` (${candidate.finishReason})` : ''}`, response.status)

      return {
        text,
        usage: {
          inputTokens: body.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: body.usageMetadata?.candidatesTokenCount ?? 0,
        },
      }
    },
  }
}
