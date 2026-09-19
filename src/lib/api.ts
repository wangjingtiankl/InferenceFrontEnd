import type { ErrorEnvelope, GatewayError } from '@/types/api'
import { peelEnvelope } from '@/lib/transport'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? ''

export class ApiError extends Error {
  code: string
  status: number
  details?: unknown
  retryAfter?: number | null

  constructor(envelope: ErrorEnvelope & { retryAfter?: number | null }) {
    super(envelope.message)
    this.name = 'ApiError'
    this.code = envelope.code
    this.status = envelope.status
    this.details = envelope.details
    this.retryAfter = envelope.retryAfter ?? null
  }
}

export class GatewayApiError extends Error {
  code: string
  type: string
  status: number
  retryAfter?: number | null

  constructor(g: GatewayError['error'], status: number, retryAfter?: number | null) {
    super(g.message)
    this.name = 'GatewayApiError'
    this.code = g.code
    this.type = g.type
    this.status = status
    this.retryAfter = retryAfter ?? g.retry_after ?? null
  }
}

/**
 * Canonical error rendering shared by query/mutation call sites:
 * ApiError → `${code}: ${message}`; any other Error (GatewayApiError included)
 * → message; anything else → the per-site fallback (each site passes its own
 * literal — there is no shared default wording).
 */
export function formatApiError(e: unknown, fallback?: string): string {
  if (e instanceof ApiError) return `${e.code}: ${e.message}`
  if (e instanceof Error) return e.message
  return fallback ?? ''
}

function buildUrl(path: string, params?: Record<string, string | number | undefined>): string {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`
  if (!params) return url
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && `${v}` !== '') qs.set(k, String(v))
  }
  const q = qs.toString()
  return q ? `${url}${url.includes('?') ? '&' : '?'}${q}` : url
}

function parseRetryAfter(res: Response): number | null {
  const v = res.headers.get('Retry-After')
  if (!v) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/**
 * Auth paths whose 401 is a flow answer (bad code, wrong password, expired
 * session probe) rather than a stale cookie — they never trigger the
 * reactive /auth/refresh replay. Phone-OTP paths stay exempt because a
 * replayed login would burn a second verify attempt on the same OTP.
 */
const REACTIVE_REFRESH_EXEMPT = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/me',
  '/auth/session',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/resend-verification',
  '/auth/phone/send-code',
  '/auth/phone/verify',
  '/auth/phone/register',
  '/auth/phone/login',
  '/auth/phone/bind',
])

let refreshInFlight: Promise<boolean> | null = null
/**
 * Single-flight POST /auth/refresh — rotates the session cookie; resolves
 * true when the backend accepted the refresh. Concurrent 401s share one
 * refresh call instead of stampeding the endpoint.
 */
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
  const retryAfter = parseRetryAfter(res)
  const ct = res.headers.get('content-type') ?? ''
  if (ct.includes('application/json')) {
    const body = (await res.json().catch(() => null)) as unknown
    if (body && typeof body === 'object' && 'error' in body) {
      const inner = (body as { error?: unknown }).error
      if (inner && typeof inner === 'object') {
        const e = inner as { type?: unknown; code?: unknown; message?: unknown; details?: unknown }
        // `error.type` exists only in the OpenAI-shaped gateway envelope; the
        // SaasKit control-plane envelope {success:false,error:{code,message,details?}}
        // carries no type and maps to ApiError.
        if (typeof e.type === 'string' && typeof e.code === 'string') {
          throw new GatewayApiError(inner as GatewayError['error'], res.status, retryAfter)
        }
        if (typeof e.code === 'string') {
          throw new ApiError({
            code: e.code,
            message: typeof e.message === 'string' ? e.message : res.statusText,
            status: res.status,
            details: e.details,
            retryAfter,
          })
        }
      }
    }
    if (body && typeof body === 'object' && 'code' in body) {
      const e = body as ErrorEnvelope
      throw new ApiError({ ...e, status: e.status ?? res.status, retryAfter })
    }
  }
  const text = await res.text().catch(() => res.statusText)
  throw new ApiError({ code: `http.${res.status}`, message: text || res.statusText, status: res.status, retryAfter })
}

/**
 * Control-plane fetch — HttpOnly cookie auth.
 * Always `credentials:"include"`, same-origin via Vite proxy.
 * Every org-scoped call must pass `orgId` via query (resolveOrg steals :id).
 * JSON responses get ONE deterministic transform: transport's `peelEnvelope`
 * strips the standard {success,data}/{data} envelope. The declared T is the
 * post-envelope wire shape — each resource fetcher digs its own keys
 * ({jobs: T[]} → .jobs), so a new backend sibling can never change a
 * fetcher's return type or be silently dropped.
 */
export async function apiFetch<T>(path: string, init?: RequestInit & { params?: Record<string, string | number | undefined>; orgId?: string }): Promise<T> {
  const { params, orgId, ...rest } = init ?? {}
  const mergedParams: Record<string, string | number | undefined> = { ...params }
  if (orgId) mergedParams.orgId = orgId
  const url = buildUrl(path, Object.keys(mergedParams).length ? mergedParams : undefined)

  const headers = new Headers(rest.headers)
  if (rest.body && !headers.has('Content-Type') && !(rest.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  let res = await fetch(url, { ...rest, headers, credentials: 'include' })
  // Reactive session renewal (frontend-contract §2.1): a 401 on a guarded
  // resource gets ONE /auth/refresh attempt, then the original request is
  // replayed with the rotated cookie. If refresh fails the original 401 is
  // thrown — Protected's redirect to /login stays the single owner of the
  // unauthenticated → /login transition. FormData bodies cannot replay
  // (stream already consumed), so they surface the 401 directly.
  if (res.status === 401 && !REACTIVE_REFRESH_EXEMPT.has(path)) {
    const refreshed = await refreshSessionCookie()
    if (refreshed && (rest.body === undefined || typeof rest.body === 'string')) {
      res = await fetch(url, { ...rest, headers, credentials: 'include' })
    }
  }
  if (!res.ok) await parseError(res)
  if (res.status === 204) return undefined as T
  const ct2 = res.headers.get('content-type') ?? ''
  if (ct2.includes('application/json')) {
    const json = (await res.json()) as unknown
    return peelEnvelope<T>(json)
  }
  return (await res.text()) as unknown as T
}

/**
 * Gateway fetch — Bearer sk-* auth (cookie is ignored on /v1/*).
 * `model` field = deployment `name` (not id), see frontend-contract.md §7.3.
 */
export async function gatewayFetch(path: string, apiKey: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  const url = buildUrl(path)
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal,
    credentials: 'omit', // dual-auth isolation: cookie ignored on /v1/* per contract §2.2
  })
  if (!res.ok && res.headers.get('content-type')?.includes('application/json')) {
    // Let caller read SSE vs error. For non-SSE, throw parsed.
    // SSE 200 responses are not thrown; caller branches on content-type text/event-stream.
    // 503 cold_start + 429 rate-limit are handled by caller via res.status + Retry-After per §4.3.
    const clone = res.clone()
    const j = (await clone.json().catch(() => null)) as unknown
    if (j && typeof j === 'object' && 'error' in j) {
      const g = j as GatewayError
      throw new GatewayApiError(g.error, res.status, parseRetryAfter(res))
    }
  }
  return res
}

export function sseParseStream(): (chunk: string) => string[] {
  let buf = ''
  return (chunk: string) => {
    buf += chunk
    const lines = buf.split('\n')
    buf = lines.pop() ?? ''
    const out: string[] = []
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue
      const data = trimmed.slice(5).trim()
      if (data === '[DONE]') continue
      out.push(data)
    }
    return out
  }
}

// readSSE yields data payloads only. 503 cold_start / 429 retryAfter are
// transport-level: gatewayFetch throws GatewayApiError (JSON) or caller checks
// res.status + Retry-After before entering this generator (see Playground run()).
// Mid-stream error events (data: {"error":…}) are surfaced as strings for caller to parse.
export async function* readSSE(res: Response): AsyncGenerator<string, void, unknown> {
  if (!res.body) return
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  const parse = sseParseStream()
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const text = decoder.decode(value, { stream: true })
      for (const data of parse(text)) {
        yield data
      }
    }
  } finally {
    reader.releaseLock()
  }
}
