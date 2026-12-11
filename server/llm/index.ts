// Picks the model from environment variables (.env locally, Vercel settings in production).
// Returns null when no key is set, so the endpoint can say "AI isn't set up" instead of crashing.
import { createGemini } from './gemini'
import type { LLM } from './types'

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite' // pinned, like jobs-followup-agent; free tier

export function llmFromEnv(env: Record<string, string | undefined> = process.env): LLM | null {
  if (!env.GEMINI_API_KEY) return null
  return createGemini({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL })
}

export type { LLM, LLMResult } from './types'
export { LLMError } from './types'
