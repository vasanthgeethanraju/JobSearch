// Vercel Function: POST /api/ai — the AI features behind /admin.
// Only the owner can use it (password in ADMIN_PASSWORD), so strangers can't spend the model quota.
// Phase 0 has one task, "ping": a tiny test call that proves the key, the model and the password all work.
import { checkAdmin } from '../server/auth'
import { LLMError, llmFromEnv } from '../server/llm'
import type { LLM } from '../server/llm'
import type { PingResult } from '../server/aiTypes'

const PING_PROMPT = 'In one short, friendly sentence, say hello to Vasanth and name one thing every good job application email includes.'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

// The logic, with the model and password passed in so tests can use a fake model
export async function handleAi(request: Request, llm: LLM | null, password: string | undefined): Promise<Response> {
  const auth = checkAdmin(request, password)
  if (auth === 'not-set-up') return json({ error: 'Admin isn’t set up: add ADMIN_PASSWORD to .env (or the Vercel settings).' }, 503)
  if (auth === 'wrong-password') return json({ error: 'Wrong password.' }, 401)
  if (!llm) return json({ error: 'AI isn’t set up: add GEMINI_API_KEY to .env (or the Vercel settings).' }, 503)

  const body = (await request.json().catch(() => null)) as { task?: string } | null
  if (body?.task !== 'ping') return json({ error: 'Unknown task.' }, 400)

  const started = Date.now()
  try {
    const { text, usage } = await llm.generate(PING_PROMPT)
    return json({ reply: text, model: llm.name, ms: Date.now() - started, usage } satisfies PingResult)
  } catch (e) {
    // The model failed (bad key, quota, timeout): say why, without leaking anything else
    return json({ error: e instanceof LLMError ? e.message : 'The AI call failed.' }, 502)
  }
}

export function POST(request: Request): Promise<Response> {
  return handleAi(request, llmFromEnv(), process.env.ADMIN_PASSWORD)
}
