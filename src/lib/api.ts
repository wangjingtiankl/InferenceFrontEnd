import type { ErrorEnvelope, GatewayError } from '@/types/api'
import { peelEnvelope as peelEnvelopePrivate } from '@/lib/transport'

function peelToCanonical<T>(raw: unknown): T {
  let cur: unknown = peelEnvelopePrivate<unknown>(raw)
  if (Array.isArray(cur)) return cur as T
  if (typeof cur !== 'object' || cur === null || Array.isArray(cur)) return cur as T

  // Collection keys observed across backend envelopes
  const collectionKeys = [
    'models',
    'versions',
    'deployments',
    'datasets',
    'jobs',
    'trainingJobs',
    'keys',
    'gpus',
    'gpuTypes',
    'specs',
    'items',
    'usage',
    'records',
    'orgs',
    'users',
  ]
  for (const k of collectionKeys) {
    const v = (cur as Record<string, unknown>)[k]
    if (Array.isArray(v)) return v as unknown as T
  }

  // Generic array detection: single array property alone or with pagination meta
  const keys = Object.keys(cur as Record<string, unknown>)
  const arrayKeys = keys.filter((k) => Array.isArray((cur as Record<string, unknown>)[k]))
  if (arrayKeys.length === 1) {
    const onlyKey = arrayKeys[0]!
    const otherKeys = keys.filter((k) => k !== onlyKey)
    const metaLookup: Record<string, true> = {
      total: true,
      count: true,
      pagination: true,
      page: true,
      pageSize: true,
      limit: true,
      offset: true,
      success: true,
    }
    if (otherKeys.length === 0 || otherKeys.every((k) => metaLookup[k])) {
      return (cur as Record<string, unknown>)[onlyKey] as unknown as T
    }
  }

  // Singleton keys
  const singletonKeys = [
    'model',
    'version',
    'deployment',
    'dataset',
    'job',
    'trainingJob',
    'key',
    'gpu',
    'org',
    'user',
    'payment',
    'profile',
    'summary',
    'catalog',
    'pool',
    'queue',
    'config',
    'capacity',
    'runtimes',
    'blob',
    'artifact',
  ]
  for (const k of singletonKeys) {
    const v = (cur as Record<string, unknown>)[k]
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const rec = v as Record<string, unknown>
      if ('id' in rec || 'lifecycleState' in rec || 'prefix' in rec || 'name' in rec || k === 'user' || k === 'org') {
        return v as unknown as T
      }
    }
  }

  if (keys.length === 1) {
    const v = (cur as Record<string, unknown>)[keys[0]!]
    if (v && typeof v === 'object' && !Array.isArray(v) && 'id' in (v as Record<string, unknown>)) {
      return v as unknown as T
    }
  }

  return cur as T
}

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

async function parseError(res: Response): Promise<never> {
  const retryAfter = parseRetryAfter(res)
  const ct = res.headers.get('content-type') ?? ''
  if (ct.includes('application/json')) {
    const body = (await res.json().catch(() => null)) as unknown
    if (body && typeof body === 'object' && 'error' in body) {
      const g = body as GatewayError
      if (g.error && typeof g.error.code === 'string') {
        throw new GatewayApiError(g.error, res.status, retryAfter)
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

  const res = await fetch(url, { ...rest, headers, credentials: 'include' })
  if (!res.ok) await parseError(res)
  if (res.status === 204) return undefined as T
  const ct2 = res.headers.get('content-type') ?? ''
  if (ct2.includes('application/json')) {
    const json = (await res.json()) as unknown
    return peelToCanonical<T>(json)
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
