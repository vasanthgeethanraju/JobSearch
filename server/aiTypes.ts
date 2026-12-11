// Shapes shared by the AI endpoint (api/ai.ts) and the admin page. Types only, no server code,
// so the browser side can import it.
export interface PingResult {
  reply: string
  model: string
  ms: number
  usage: { inputTokens: number; outputTokens: number }
}
