// A stand-in model for tests: answers instantly from a script, records every prompt, never calls the network
import type { LLM, LLMResult } from './types'

export function createFakeLLM(answer: string | ((prompt: string) => string) = 'ok') {
  const prompts: string[] = []
  const llm: LLM = {
    name: 'fake',
    async generate(prompt: string): Promise<LLMResult> {
      prompts.push(prompt)
      const text = typeof answer === 'function' ? answer(prompt) : answer
      return { text, usage: { inputTokens: prompt.length, outputTokens: text.length } }
    },
  }
  return { llm, prompts }
}
