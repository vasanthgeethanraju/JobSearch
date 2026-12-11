// What the app needs from any language model. Gemini today; Ollama or Claude later only need a new file
// that fits this shape. The rest of the app (and the tests, with a fake) never know which one is behind it.
export interface LLM {
  readonly name: string // e.g. "gemini-3.5-flash-lite", shown on the admin page
  generate(prompt: string): Promise<LLMResult>
}

export interface LLMResult {
  text: string
  // Tokens are the pieces of text a model reads and writes (roughly ¾ of a word each).
  // Free tiers and prices are counted in tokens, so every call reports them.
  usage: { inputTokens: number; outputTokens: number }
}

// Thrown for anything the caller should show as "the AI failed": bad key, quota used up, timeout, empty answer
export class LLMError extends Error {
  readonly status: number // the provider's HTTP status, or 0 when it never answered
  constructor(message: string, status = 0) {
    super(message)
    this.status = status
  }
}
