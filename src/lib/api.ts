import type { ErrorEnvelope, GatewayError } from '@/types/api'
import { peelEnvelopeWithMeta, type EnvelopeMeta } from '@/lib/transport'
import { reportError } from '@/lib/report'

const API_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) ?? '') + '/api'

const ROOT_PROBE_PATHS = new Set(['/health', '/ready'])

export class ApiError extends Error {
  code: string
  status: number
  details?: unknown
  retryAfter?: number | null
  requestId?: string
  traceId?: string

  constructor(envelope: ErrorEnvelope & { retryAfter?: number | null }, corr?: { requestId?: string | null; traceId?: string | null }) {
    super(envelope.message)
    this.name = 'ApiError'
    this.code = envelope.code
    this.status = envelope.status
    this.details = envelope.details
    this.retryAfter = envelope.retryAfter ?? null
    if (corr?.requestId) this.requestId = corr.requestId
    if (corr?.traceId) this.traceId = corr.traceId
  }
}

export class GatewayApiError extends Error {
  code: string
  type: string
  status: number
  retryAfter?: number | null
  requestId?: string
  traceId?: string

  constructor(g: GatewayError['error'], status: number, retryAfter?: number | null, corr?: { requestId?: string | null; traceId?: string | null }) {
    super(g.message)
    this.name = 'GatewayApiError'
    this.code = g.code
    this.type = g.type
    this.status = status
    this.retryAfter = retryAfter ?? g.retry_after ?? null
    if (corr?.requestId) this.requestId = corr.requestId
    if (corr?.traceId) this.traceId = corr.traceId
  }
}

export type TranslateFn = (key: string, opts?: Record<string, unknown>) => string

export function formatApiError(e: unknown, fallback?: string): string {
  if (e instanceof ApiError) return e.message.startsWith(`${e.code}: `) ? e.message : `${e.code}: ${e.message}`
  if (e instanceof Error) return e.message
  return fallback ?? ''
}

function buildUrl(path: string, params?: Record<string, string | number | undefined>): string {
  if (/^(https?:)?\/\//i.test(path)) {
    throw new Error(`buildUrl: relative resource paths only — refusing absolute URL target "${path}"`)
  }
  if (/^\/api(\/|$)/i.test(path)) {
    throw new Error(`buildUrl: path already carries the /api namespace — pass the unprefixed resource path instead of "${path}"`)
  }
  const url = `${ROOT_PROBE_PATHS.has(path) ? '' : API_BASE}${path}`
  if (!params) return url
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && `${v}` !== '') qs.set(k, String(v))
  }
  const q = qs.toString()
  return q ? `${url}${url.includes('?') ? '&' : '?'}${q}` : url
}

export function parseRetryAfter(res: Response): number | null {
  const v = res.headers.get('Retry-After')
  if (!v) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

const REACTIVE_REFRESH_EXEMPT = new Set([
  '/auth/refresh',
  '/auth/logout',
  '/auth/me',
  '/auth/phone/send-code',
  '/auth/phone/verify',
  '/auth/phone/register',
  '/auth/phone/login',
  '/auth/phone/bind',
])

let refreshInFlight: Promise<boolean> | null = null
function refreshSessionCookie(): Promise<boolean> {
  refreshInFlight ??= fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null
    })
  return refreshInFlight
}

async function parseError(res: Response): Promise<never> {
  const err: unknown = await parseErrorInner(res).catch((e: unknown) => e)
  if (res.status >= 500 && (err instanceof ApiError || err instanceof GatewayApiError)) {
    reportError(err, 'api_error')
  }
  throw err
}

function classifyErrorBody(res: Response, text: string, retryAfter: number | null): ApiError | GatewayApiError {
  const traceId = res.headers.get('x-trace-id')
  let requestId = res.headers.get('x-request-id')
  const ct = res.headers.get('content-type') ?? ''
  if (ct.includes('application/json')) {
    let body: unknown = null
    try {
      body = JSON.parse(text)
    } catch {
    }
    if (body && typeof body === 'object' && 'error' in body) {
      const inner: unknown = body.error
      if (inner && typeof inner === 'object') {
        const e = inner as { type?: unknown; code?: unknown; message?: unknown; details?: unknown; request_id?: unknown }
        if (typeof e.request_id === 'string') requestId = e.request_id
        if (typeof e.type === 'string' && typeof e.code === 'string') {
          return new GatewayApiError(inner as GatewayError['error'], res.status, retryAfter, { requestId, traceId })
        }
        if (typeof e.code === 'string') {
          return new ApiError({
            code: e.code,
            message: typeof e.message === 'string' ? e.message : res.statusText,
            status: res.status,
            details: e.details,
            retryAfter,
          }, { requestId, traceId })
        }
      }
    }
    if (body && typeof body === 'object' && 'code' in body) {
      const e = body as ErrorEnvelope
      return new ApiError({ ...e, status: e.status ?? res.status, retryAfter }, { requestId, traceId })
    }
  }
  return new ApiError({ code: `http.${res.status}`, message: text || res.statusText, status: res.status, retryAfter }, { requestId, traceId })
}

export async function parseErrorInner(res: Response): Promise<never> {
  const text = await res.text().catch(() => res.statusText)
  throw classifyErrorBody(res, text, parseRetryAfter(res))
}

export type ApiFetchInit = RequestInit & { params?: Record<string, string | number | undefined>; orgId?: string }

async function requestControlPlane(path: string, init?: ApiFetchInit): Promise<Response> {
  const { params, orgId, ...rest } = init ?? {}
  const mergedParams: Record<string, string | number | undefined> = { ...params }
  if (orgId) mergedParams.orgId = orgId
  const url = buildUrl(path, Object.keys(mergedParams).length ? mergedParams : undefined)

  const headers = new Headers(rest.headers)
  if (rest.body && !headers.has('Content-Type') && !(rest.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  let res: Response
  try {
    res = await fetch(url, { ...rest, headers, credentials: 'include' })
  } catch (err) {
    reportError(err, 'api_error', { extra: { endpoint: path } })
    throw err
  }
  if (res.status === 401 && !REACTIVE_REFRESH_EXEMPT.has(path)) {
    const refreshed = await refreshSessionCookie()
    if (refreshed && (rest.body === undefined || typeof rest.body === 'string')) {
      try {
        res = await fetch(url, { ...rest, headers, credentials: 'include' })
      } catch (err) {
        reportError(err, 'api_error', { extra: { endpoint: path, replay: true } })
        throw err
      }
    }
  }
  if (!res.ok) await parseError(res)
  return res
}

export async function apiFetchWithMeta<T, M = EnvelopeMeta>(
  path: string,
  init?: ApiFetchInit,
): Promise<{ data: T; meta?: M }> {
  const res = await requestControlPlane(path, init)
  if (res.status === 204) return { data: undefined as T }
  const ct2 = res.headers.get('content-type') ?? ''
  if (ct2.includes('application/json')) {
    const json = (await res.json()) as unknown
    return peelEnvelopeWithMeta<T, M>(json)
  }
  return { data: (await res.text()) as unknown as T }
}

export async function apiFetch<T>(path: string, init?: ApiFetchInit): Promise<T> {
  return (await apiFetchWithMeta<T>(path, init)).data
}

export async function gatewayFetch(path: string, apiKey: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  const url = buildUrl(path)
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal,
      credentials: 'omit',
    })
  } catch (err) {
    reportError(err, 'api_error', { extra: { endpoint: path } })
    throw err
  }
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText)
    const err = classifyErrorBody(res, text, parseRetryAfter(res))
    if (res.status >= 500) reportError(err, 'api_error', { extra: { endpoint: path } })
    throw err
  }
  return res
}

export type SSEEvent = { event: string; data: string; id?: string }

export function sseParseStream(): (chunk: string, flush?: boolean) => SSEEvent[] {
  let buf = ''
  let data: string[] = []
  let event = ''
  let id: string | undefined

  function dispatch(): SSEEvent | null {
    const joined = data.join('\n')
    const frame: SSEEvent | null =
      joined !== '' && joined !== '[DONE]' ? { event: event || 'message', data: joined, id } : null
    data = []
    event = ''
    id = undefined
    return frame
  }

  function processLine(line: string, out: SSEEvent[]): void {
    if (line === '') {
      const frame = dispatch()
      if (frame) out.push(frame)
      return
    }
    if (line.startsWith(':')) return
    const colon = line.indexOf(':')
    const field = colon === -1 ? line : line.slice(0, colon)
    let value = colon === -1 ? '' : line.slice(colon + 1)
    if (value.startsWith(' ')) value = value.slice(1)
    if (field === 'data') data.push(value)
    else if (field === 'event') event = value
    else if (field === 'id') {
      if (!value.includes('\0')) id = value
    }
  }

  return (chunk: string, flush = false) => {
    buf += chunk
    const holdCR = !flush && buf.endsWith('\r')
    const lines = buf.slice(0, holdCR ? -1 : buf.length).split(/\r\n|\r|\n/)
    buf = (lines.pop() ?? '') + (holdCR ? '\r' : '')
    const out: SSEEvent[] = []
    for (const line of lines) processLine(line, out)
    if (flush) {
      if (buf !== '') {
        processLine(buf, out)
        buf = ''
      }
      const frame = dispatch()
      if (frame) out.push(frame)
    }
    return out
  }
}

export async function* readSSE(res: Response): AsyncGenerator<SSEEvent, void, unknown> {
  if (!res.body) return
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  const parse = sseParseStream()
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const text = decoder.decode(value, { stream: true })
      for (const frame of parse(text)) {
        yield frame
      }
    }
    for (const frame of parse('', true)) {
      yield frame
    }
  } finally {
    reader.releaseLock()
  }
}
