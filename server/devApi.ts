// Runs the Vercel Functions in api/ inside `npm run dev`, so /api/jobs and /api/ai work on your laptop
// exactly as they do on Vercel: /api/ai → api/ai.ts → its exported POST (or GET) function.
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import type { IncomingMessage } from 'node:http'
import type { Plugin } from 'vite'

type Handler = (request: Request) => Promise<Response>

async function readBody(req: IncomingMessage): Promise<Buffer | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks)
}

export function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        const name = url.pathname.match(/^\/api\/([a-z0-9-]+)$/)?.[1]
        const file = name && resolve(server.config.root, 'api', `${name}.ts`)
        if (!file || !existsSync(file)) return next()

        try {
          // ssrLoadModule reloads the file when it changes, like the rest of the dev server
          const mod = (await server.ssrLoadModule(file)) as Record<string, Handler | undefined>
          const handler = mod[req.method ?? 'GET']
          if (!handler) {
            res.statusCode = 405
            return res.end('Method not allowed')
          }
          const headers = new Headers()
          for (const [key, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(key, value)
          const response = await handler(new Request(url, { method: req.method, headers, body: await readBody(req) }))
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (e) {
          server.config.logger.error(`[dev-api] ${req.url}: ${e instanceof Error ? e.stack : e}`)
          res.statusCode = 500
          res.end('Dev API error, see the terminal')
        }
      })
    },
  }
}
