import type { IncomingMessage, ServerResponse } from 'node:http'
import { seedDb, DEMO } from './seed.js'
import { allRoutes } from './server.js'
import { matchRoute, type Ctx } from './router.js'
import type { Db } from './rows.js'
import { peelEnvelope } from '../src/lib/transport'

export { DEMO }

export const dig = <T>(body: unknown, key: string): T =>
  (peelEnvelope<Record<string, unknown>>(body))[key] as T

export function errorCode(res: FakeRes): string {
  const body = res.json()
  if (typeof body !== 'object' || body === null || !('error' in body)) return ''
  const error = body.error
  if (typeof error !== 'object' || error === null || !('code' in error)) return ''
  return typeof error.code === 'string' ? error.code : ''
}

export class FakeRes {
  statusCode = 200
  headers: Record<string, string> = {}
  bodyText = ''
  chunks: string[] = []
  ended = false

  setHeader(k: string, v: unknown): void {
    this.headers[String(k).toLowerCase()] = String(v)
  }
  end(b?: unknown): void {
    this.ended = true
    if (b != null) this.bodyText += typeof b === 'string' ? b : String(b)
  }
  write(b: unknown): boolean {
    this.chunks.push(typeof b === 'string' ? b : String(b))
    return true
  }
  flushHeaders(): void {}
  on(): void {}
  get writableEnded(): boolean {
    return this.ended
  }
  header(name: string): string | undefined {
    return this.headers[name.toLowerCase()]
  }
  json(): unknown {
    return JSON.parse(this.bodyText) as unknown
  }
}

type CallOptions = {
  body?: unknown
  cookie?: Record<string, string>
  auth?: string
  headers?: Record<string, string>
  now?: number
}

export function makeDb(nowMs = Date.now()): { db: Db; setNow: (t: number) => void } {
  let t = nowMs
  const db = seedDb(() => t)
  return { db, setNow: (n: number) => (t = n) }
}

export function call(
  db: Db,
  method: string,
  path: string,
  opts: CallOptions = {},
): { res: FakeRes; ctx: Ctx } {
  const res = new FakeRes()
  const [pathname, search = ''] = path.split('?')
  const req = {
    method,
    url: path,
    headers: { ...opts.headers, ...(opts.auth ? { authorization: opts.auth } : {}), ...(opts.cookie ? { cookie: Object.entries(opts.cookie).map(([k, v]) => `${k}=${v}`).join('; ') } : {}) },
    on: (_: string, __: () => void) => {},
  } as unknown as IncomingMessage

  const sessionToken = opts.cookie?.['session']
  const session = sessionToken ? db.sessions.get(sessionToken) : undefined
  const user = session && session.expiresAt > db.now() ? (db.users.find((u) => u.id === session.userId) ?? null) : null

  const ctx: Ctx = {
    req,
    res: res as unknown as ServerResponse,
    method: method.toUpperCase(),
    path: pathname ?? '/',
    query: new URLSearchParams(search),
    params: {},
    body: opts.body ?? null,
    cookies: opts.cookie ?? {},
    db,
    user,
  }

  const match = matchRoute(allRoutes(), ctx.method, ctx.path)
  if (!match) {
    throw new Error(`No mock route for ${method} ${path}`)
  }
  ctx.params = match.params
  const maybePromise = match.route.handler(ctx) as unknown
  if (maybePromise instanceof Promise) {
    ;(ctx as Ctx & { __done?: Promise<void> }).__done = maybePromise as Promise<void>
  }
  return { res, ctx: ctx as Ctx & { __done?: Promise<void> } }
}

export async function callAsync(
  db: Db,
  method: string,
  path: string,
  opts: CallOptions = {},
): Promise<{ res: FakeRes; ctx: Ctx }> {
  const { res, ctx } = call(db, method, path, opts)
  await (ctx as Ctx & { __done?: Promise<void> }).__done
  return { res, ctx }
}

export async function demoCookie(db: Db): Promise<Record<string, string>> {
  const { res } = await callAsync(db, 'POST', '/auth/login', { body: { email: DEMO.email, password: DEMO.password } })
  if (res.statusCode !== 200) throw new Error(`demo login failed: ${res.statusCode} ${res.bodyText}`)
  const setCookie = res.header('set-cookie') ?? ''
  const token = /session=([^;]+)/.exec(setCookie)?.[1]
  if (!token) throw new Error('no session cookie set')
  return { session: decodeURIComponent(token) }
}

export const ORG = '11111111-1111-4111-8111-111111111111'

export function sessionCookie(db: Db, userId: string): Record<string, string> {
  if (!db.users.some((u) => u.id === userId)) throw new Error(`no seeded user ${userId}`)
  const token = `mock-session-${userId}-${Math.random().toString(36).slice(2, 10)}`
  db.sessions.set(token, { token, userId, expiresAt: db.now() + 7 * 864e5 })
  return { session: token }
}
