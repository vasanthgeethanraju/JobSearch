// The /admin password check. It must happen here on the server: anything the browser could check,
// the browser would have to know, and the browser's code is public.
import { createHash, timingSafeEqual } from 'node:crypto'

export type AdminCheck = 'ok' | 'not-set-up' | 'wrong-password'

export function checkAdmin(request: Request, password = process.env.ADMIN_PASSWORD): AdminCheck {
  if (!password) return 'not-set-up'
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
  // Compare hashes in constant time: a plain === returns faster the earlier the first wrong character is,
  // and that timing difference can be used to guess a password one character at a time
  const hash = (s: string) => createHash('sha256').update(s).digest()
  return timingSafeEqual(hash(given), hash(password)) ? 'ok' : 'wrong-password'
}
