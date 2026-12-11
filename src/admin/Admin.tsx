import { useState } from 'react'
import type { FormEvent } from 'react'
import { KeyRound, Sparkles } from 'lucide-react'
import type { PingResult } from '../../server/aiTypes'
import Header from '../sift/Header'
import Footer from '../sift/Footer'
import { input, muted, primaryButton, surface } from '../sift/ui'

// The owner's AI tools. Not linked anywhere; the password is checked by the server (api/ai.ts),
// so finding this page gets a stranger nothing.
const PASSWORD_KEY = 'admin:password' // sessionStorage: forgotten when the tab closes

function readPassword(): string {
  try {
    return sessionStorage.getItem(PASSWORD_KEY) ?? ''
  } catch {
    return ''
  }
}

function Admin() {
  const [password, setPassword] = useState(readPassword)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<PingResult | null>(null)
  const [error, setError] = useState('')

  async function testAi(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${password}` },
        body: JSON.stringify({ task: 'ping' }),
      })
      const body = await response.json().catch(() => ({ error: `The server answered ${response.status} with no details.` }))
      if (!response.ok) throw new Error(body.error)
      try { sessionStorage.setItem(PASSWORD_KEY, password) } catch { /* private mode: ask again next time */ }
      setResult(body)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <Header active={null} appliedCount={0} />
      <main className="mx-auto max-w-2xl px-4 py-6 sm:py-8 flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI admin</h1>
          <p className={`mt-1 text-sm ${muted}`}>Your AI tools. Phase 0: check that the model, the key and the password work.</p>
        </div>

        <form onSubmit={testAi} className={`${surface} rounded-xl p-5 flex flex-col gap-3`}>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Admin password
            <span className="relative">
              <KeyRound size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="ADMIN_PASSWORD from .env"
                className={`${input} w-full pl-9 font-normal`}
              />
            </span>
          </label>
          <button type="submit" disabled={busy || !password} className={`${primaryButton} self-start disabled:opacity-50 disabled:cursor-not-allowed`}>
            <Sparkles size={16} /> {busy ? 'Asking the AI…' : 'Test the AI'}
          </button>
        </form>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        {result && (
          <section className={`${surface} rounded-xl p-5 flex flex-col gap-3`} aria-live="polite">
            <p className="text-lg leading-relaxed">“{result.reply}”</p>
            <dl className={`grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs ${muted}`}>
              <div><dt>Model</dt><dd className="font-mono text-zinc-900 dark:text-zinc-100">{result.model}</dd></div>
              <div><dt>Time</dt><dd className="font-mono text-zinc-900 dark:text-zinc-100">{(result.ms / 1000).toFixed(1)} s</dd></div>
              <div><dt>Tokens in</dt><dd className="font-mono text-zinc-900 dark:text-zinc-100">{result.usage.inputTokens}</dd></div>
              <div><dt>Tokens out</dt><dd className="font-mono text-zinc-900 dark:text-zinc-100">{result.usage.outputTokens}</dd></div>
            </dl>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Admin
