/**
 * Client-side error reporting — the console's half of the dogfood
 * observability loop. Reports land as `client_event` facts via
 * `POST /observability/client-events` (unauthenticated by design — a
 * login-page crash must still report; the backend bounds abuse with a
 * per-IP rate limit + body cap + per-field length caps).
 *
 * Sources: window 'error' + 'unhandledrejection' (installed once from
 * main.tsx), ErrorBoundary.componentDidCatch, and the transport layer
 * (apiFetch/gatewayFetch report network failures + 5xx responses only —
 * 4xx/503-cold-start are handled flow, not defects).
 *
 * Rules:
 * - Never throws, never blocks — every failure is swallowed; reporting
 *   must never crash or slow the app it observes.
 * - Content discipline: message/stack are error text only, capped here AND
 *   at ingest; `path` is the SPA pathname only (never query — orgId and
 *   worse can ride it); no request bodies, response bodies, cookies,
 *   headers, or storage values are ever sent. Wire errors
 *   (ApiError/GatewayApiError) are message/stack-suppressed entirely — their
 *   message IS response text (envelope message or raw body) and their stack
 *   repeats it — they beacon the fixed `name: code (HTTP status)` label only.
 * - Client-side throttle + dedup: a crash loop cannot beacon-storm the
 *   endpoint — MAX_PER_SESSION total, MAX_PER_WINDOW per WINDOW_MS, and the
 *   same (kind + message + path) dedups inside a window.
 * - sendBeacon is the primary transport (it survives page unload — the
 *   exact moment crash reports matter most); fetch+keepalive is the
 *   fallback when sendBeacon is unavailable or refuses the payload.
 * - VITE_MOCK mode: the whole module is a no-op — a mock backend has no
 *   /observability endpoint and demo sessions produce no real signal.
 */
import { ACTIVE_ORG_KEY } from '@/lib/constants'

// Same VITE_API_BASE env read as api.ts (this module cannot import it —
// api.ts imports reportError). The transport appends '/api'; the beacon is
// a raw fetch/sendBeacon so it joins the namespace itself.
const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? ''
const ENDPOINT = `${API_BASE}/api/observability/client-events`
// Read lazily (not a module-level const) so tests can pin VITE_MOCK via
// vi.stubEnv — a static import would capture the ambient local .env instead.
function mockEnabled(): boolean {
  return ['true', '1', 'on', 'yes'].includes(
    String(import.meta.env.VITE_MOCK ?? '').toLowerCase(),
  )
}

const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 20
const MAX_PER_SESSION = 50
const MAX_MESSAGE = 2000
const MAX_STACK = 8000

export type ClientEventKind =
  | 'window_error'
  | 'unhandled_rejection'
  | 'error_boundary'
  | 'api_error'

export interface ClientEventInput {
  eventKind: ClientEventKind
  message?: string
  stack?: string
  /** `x-request-id` / `x-trace-id` off the failing response — join keys
   *  into analytics_inference_requests on the backend. */
  requestId?: string | null
  traceId?: string | null
  httpStatus?: number
  /** Small structured fields (error name, component stack, endpoint) —
   *  never user input. */
  extra?: Record<string, string | number | boolean>
}

let windowStart = 0
let sentThisWindow = 0
let sentThisSession = 0
/** dedupKey → last-sent epoch ms (inside the current window). */
const seen = new Map<string, number>()

function mintEventId(): string {
  // crypto.randomUUID exists on all modern browsers + jsdom; the fallback
  // keeps very old engines reporting (the backend only needs ≤64 chars).
  return typeof crypto?.randomUUID === 'function'
    ? crypto.randomUUID()
    : `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

function storedOrgId(): string | undefined {
  try {
    const v = localStorage.getItem(ACTIVE_ORG_KEY)
    // The backend enforces uuid shape — drop a non-uuid value client-side
    // rather than send a guaranteed-400.
    return v !== null &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
      ? v
      : undefined
  } catch {
    return undefined
  }
}

function send(payload: Record<string, unknown>): void {
  try {
    const init = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'omit' as const,
      keepalive: true,
      body: JSON.stringify(payload),
    }
    // Blob carries the JSON content-type; sendBeacon queues delivery even
    // mid-unload where a keepalive fetch can still be cancelled.
    if (typeof navigator.sendBeacon === 'function') {
      if (navigator.sendBeacon(ENDPOINT, new Blob([init.body], { type: 'application/json' }))) return
    }
    void fetch(ENDPOINT, init).catch(() => {})
  } catch {
    // reporting must never throw
  }
}

export function reportClientEvent(input: ClientEventInput): void {
  if (mockEnabled()) return
  try {
    const now = Date.now()
    if (now - windowStart > WINDOW_MS) {
      windowStart = now
      sentThisWindow = 0
      seen.clear()
    }
    if (sentThisSession >= MAX_PER_SESSION || sentThisWindow >= MAX_PER_WINDOW) return
    const dedupKey = `${input.eventKind}:${input.message ?? ''}:${location.pathname}`
    const seenAt = seen.get(dedupKey)
    if (seenAt !== undefined && now - seenAt < WINDOW_MS) return
    seen.set(dedupKey, now)
    sentThisWindow++
    sentThisSession++

    const payload = {
      eventId: mintEventId(),
      orgId: storedOrgId(),
      eventKind: input.eventKind,
      message: input.message?.slice(0, MAX_MESSAGE),
      stack: input.stack?.slice(0, MAX_STACK),
      path: location.pathname.slice(0, 500),
      requestId: input.requestId ?? undefined,
      traceId: input.traceId ?? undefined,
      httpStatus: input.httpStatus,
      userAgent: navigator.userAgent.slice(0, 300),
      occurredAtMs: now,
      // Build identity (vite define → SOURCE_COMMIT at image build) — a crash
      // report without a build can't be attributed to a deploy.
      buildId: typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev',
      extra: input.extra,
    }
    send(payload)
  } catch {
    // reporting must never throw
  }
}

/**
 * Normalize an unknown thrown value into a client event. Correlation ids
 * are picked up duck-typed — ApiError/GatewayApiError carry `requestId`,
 * `traceId`, `status` captured off the failing response.
 *
 * Wire errors (duck-typed `code: string` + `status: number` — the shape both
 * transport classes carry by construction; this module cannot import api.ts,
 * which imports it) never contribute text: their `message` is server response
 * text (envelope message, or the raw body for unrecognized payloads) and V8
 * `stack` repeats that message on its first line. They beacon the fixed
 * `name: code (HTTP status)` label instead — code + status + correlation ids,
 * zero response text, on every reporting path. Display is untouched: the
 * thrown error keeps its message; only this reporter substitutes. Non-wire
 * errors (client-side exceptions) keep message + stack.
 */
export function reportError(
  err: unknown,
  eventKind: ClientEventKind,
  fields: Omit<ClientEventInput, 'eventKind' | 'message' | 'stack'> = {},
): void {
  const e = err instanceof Error ? err : new Error(typeof err === 'string' ? err : 'non-error thrown')
  const corr = err as { requestId?: string; traceId?: string; code?: unknown; status?: unknown }
  const wireCode = typeof corr.code === 'string' ? corr.code : null
  const wireStatus = typeof corr.status === 'number' ? corr.status : null
  const wireLabel =
    wireCode !== null && wireStatus !== null ? `${e.name}: ${wireCode} (HTTP ${wireStatus})` : null
  reportClientEvent({
    eventKind,
    message: (wireLabel ?? `${e.name}: ${e.message}`).slice(0, MAX_MESSAGE),
    stack: wireLabel === null ? e.stack : undefined,
    requestId: fields.requestId ?? corr.requestId,
    traceId: fields.traceId ?? corr.traceId,
    httpStatus: fields.httpStatus ?? (wireStatus ?? undefined),
    extra: fields.extra,
  })
}

let installed = false
/**
 * Mount the global capture surfaces once (main.tsx). Idempotent — repeat
 * calls (HMR, tests) don't double-report.
 */
export function installGlobalErrorReporters(): void {
  if (installed || mockEnabled()) return
  installed = true
  window.addEventListener('error', (ev) => {
    reportError(ev.error ?? ev.message, 'window_error', {
      extra: {
        filename: String(ev.filename ?? ''),
        lineno: ev.lineno ?? 0,
        colno: ev.colno ?? 0,
      },
    })
  })
  window.addEventListener('unhandledrejection', (ev) => {
    reportError(ev.reason, 'unhandled_rejection')
  })
}

/** Test seam — reset the throttle/dedup window between specs. */
export function resetClientEventThrottleForTest(): void {
  windowStart = 0
  sentThisWindow = 0
  sentThisSession = 0
  seen.clear()
}
