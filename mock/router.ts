// Tiny method+pattern router and HTTP glue for the mock API middleware.
// Runs inside Vite's dev/preview server (Node connect), before the proxy.

import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Db, UserRow } from './db'

export type Ctx = {
  req: IncomingMessage
  res: ServerResponse
  method: string
  path: string
  query: URLSearchParams
  params: Record<string, string>
  body: unknown
  cookies: Record<string, string>
  db: Db
  user: UserRow | null
  /** Gateway-issued request id (/v1/* only) — echoed into error.request_id
   *  and the x-request-id header, mirroring the backend's requestIdMiddleware. */
  requestId?: string
}

export type Route = {
  method: string
  pattern: string
  public?: boolean
  handler: (ctx: Ctx) => void | Promise<void>
}

export function matchRoute(routes: Route[], method: string, path: string): { route: Route; params: Record<string, string> } | null {
  for (const route of routes) {
    if (route.method !== method) continue
    const params = matchPattern(route.pattern, path)
    if (params) return { route, params }
  }
  return null
}

export function matchPattern(pattern: string, path: string): Record<string, string> | null {
  const pParts = pattern.split('/').filter(Boolean)
  const aParts = path.split('/').filter(Boolean)
  if (pParts.length !== aParts.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < pParts.length; i++) {
    const p = pParts[i]!
    const a = aParts[i]!
    if (p.startsWith(':')) {
      params[p.slice(1)] = decodeURIComponent(a)
    } else if (p !== a) {
      return null
    }
  }
  return params
}

export function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie
  const out: Record<string, string> = {}
  if (!header) return out
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=')
    if (idx < 0) continue
    const k = pair.slice(0, idx).trim()
    const v = pair.slice(idx + 1).trim()
    if (k) out[k] = decodeURIComponent(v)
  }
  return out
}

export async function readBody(req: IncomingMessage, limitBytes = 512 * 1024 * 1024): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buf = chunk as Buffer
    size += buf.length
    if (size > limitBytes) throw new Error('body too large')
    chunks.push(buf)
  }
  if (chunks.length === 0) return null
  const text = Buffer.concat(chunks).toString('utf8')
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

export function json(ctx: Ctx, status: number, payload: unknown, headers?: Record<string, string>): void {
  if (ctx.res.writableEnded) return
  const body = JSON.stringify(payload)
  ctx.res.statusCode = status
  ctx.res.setHeader('Content-Type', 'application/json; charset=utf-8')
  ctx.res.setHeader('Cache-Control', 'no-store')
  for (const [k, v] of Object.entries(headers ?? {})) ctx.res.setHeader(k, v)
  ctx.res.end(body)
}

export function fail(ctx: Ctx, status: number, code: string, message: string, details?: unknown, headers?: Record<string, string>): void {
  // SaasKit global envelope (@saaskit/shared err): {success:false, error:{code,message,details?}}
  const error: { code: string; message: string; details?: unknown } = { code, message }
  if (details !== undefined) error.details = details
  json(ctx, status, { success: false, error }, headers)
}

// SaasKit global envelope (@saaskit/shared ok): {success:true, data}
export function ok(ctx: Ctx, status: number, data: unknown, headers?: Record<string, string>): void {
  json(ctx, status, { success: true, data }, headers)
}

export function gatewayError(ctx: Ctx, status: number, type: string, code: string, message: string, retryAfter?: number | null, param?: string): void {
  // Backend wire.ts omits undefined keys — only fields with a value cross the
  // wire, and the gateway-issued request id rides along for client reports.
  const error: Record<string, unknown> = { type, message, code }
  if (param !== undefined) error.param = param
  if (retryAfter != null) error.retry_after = retryAfter
  if (ctx.requestId) error.request_id = ctx.requestId
  const headers: Record<string, string> = {}
  if (retryAfter != null) headers['Retry-After'] = String(retryAfter)
  json(ctx, status, { error }, headers)
}

export function setSessionCookie(ctx: Ctx, token: string, maxAgeSeconds: number): void {
  ctx.res.setHeader(
    'Set-Cookie',
    `session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`,
  )
}

export function clearSessionCookie(ctx: Ctx): void {
  ctx.res.setHeader('Set-Cookie', 'session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0')
}

// SSE writer — chunked text/event-stream with periodic flush; aborts silently
// once the client disconnects (res.closed / writableEnded).
export class SseWriter {
  private readonly res: ServerResponse
  private closed = false

  constructor(ctx: Ctx) {
    this.res = ctx.res
    ctx.res.statusCode = 200
    ctx.res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    ctx.res.setHeader('Cache-Control', 'no-cache, no-transform')
    ctx.res.setHeader('Connection', 'keep-alive')
    ctx.res.setHeader('X-Accel-Buffering', 'no')
    ctx.res.flushHeaders()
    ctx.req.on('close', () => {
      this.closed = true
    })
  }

  get isOpen(): boolean {
    return !this.closed && !this.res.writableEnded
  }

  event(data: string): void {
    if (!this.isOpen) return
    this.res.write(`data: ${data}\n\n`)
  }

  namedEvent(event: string, data: string): void {
    if (!this.isOpen) return
    this.res.write(`event: ${event}\ndata: ${data}\n\n`)
  }

  done(): void {
    if (!this.isOpen) return
    this.res.write('data: [DONE]\n\n')
    this.res.end()
  }

  close(): void {
    if (!this.res.writableEnded) this.res.end()
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
