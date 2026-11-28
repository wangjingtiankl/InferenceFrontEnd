import { ACTIVE_ORG_KEY } from '@/lib/constants'
import { isOrgId } from '@/lib/org-id'
import type { paths } from '@/types/openapi'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? ''
const ENDPOINT = `${API_BASE}/api/observability/client-events`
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

const FUNNEL_MAX_PER_SESSION = 40
const FUNNEL_DEDUPE_MS = 2_000

const PAGE_MAX_PER_SESSION = 200
const PAGE_DEDUPE_MS = 2_000

export type ClientEventKind =
  | 'window_error'
  | 'unhandled_rejection'
  | 'error_boundary'
  | 'api_error'
  | 'funnel_step'
  | 'page_view'

export const FUNNEL_STEPS = [
  'calculator_view',
  'calculator_click_pricing',
  'calculator_click_uses',
] as const

export type FunnelStep = (typeof FUNNEL_STEPS)[number]

type WireEventKind =
  paths['/api/observability/client-events']['post']['requestBody']['content']['application/json']['eventKind']
type AssertEqual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never
const EVENT_KIND_PARITY: AssertEqual<ClientEventKind, WireEventKind> = true
void EVENT_KIND_PARITY

export interface ClientEventInput {
  eventKind: ClientEventKind
  message?: string
  stack?: string
  requestId?: string | null
  traceId?: string | null
  httpStatus?: number
  extra?: Record<string, string | number | boolean>
}

let windowStart = 0
let sentThisWindow = 0
let sentThisSession = 0
const seen = new Map<string, number>()
let funnelSentThisSession = 0
const funnelSeenAt = new Map<string, number>()
let pageSentThisSession = 0
const pageSeenAt = new Map<string, number>()

function mintEventId(): string {
  return typeof crypto?.randomUUID === 'function'
    ? crypto.randomUUID()
    : `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

function storedOrgId(): string | undefined {
  try {
    const v = localStorage.getItem(ACTIVE_ORG_KEY)
    return v !== null && isOrgId(v) ? v : undefined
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
    if (typeof navigator.sendBeacon === 'function') {
      if (navigator.sendBeacon(ENDPOINT, new Blob([init.body], { type: 'application/json' }))) return
    }
    void fetch(ENDPOINT, init).catch(() => {})
  } catch {
  }
}

function reportBase(now: number) {
  return {
    eventId: mintEventId(),
    occurredAtMs: now,
    path: location.pathname.slice(0, 500),
    userAgent: navigator.userAgent.slice(0, 300),
    appVersion: typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev',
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

    send({
      ...reportBase(now),
      orgId: storedOrgId(),
      eventKind: input.eventKind,
      message: input.message?.slice(0, MAX_MESSAGE),
      stack: input.stack?.slice(0, MAX_STACK),
      requestId: input.requestId ?? undefined,
      traceId: input.traceId ?? undefined,
      httpStatus: input.httpStatus,
      extra: input.extra,
    })
  } catch {
  }
}

export function reportFunnelStep(step: FunnelStep): void {
  if (mockEnabled()) return
  try {
    const now = Date.now()
    if (funnelSentThisSession >= FUNNEL_MAX_PER_SESSION) return
    const last = funnelSeenAt.get(step)
    if (last !== undefined && now - last < FUNNEL_DEDUPE_MS) return
    funnelSeenAt.set(step, now)
    funnelSentThisSession++
    send({
      ...reportBase(now),
      eventKind: 'funnel_step',
      extra: { step },
    })
  } catch {
  }
}

export function reportPageView(path: string): void {
  if (mockEnabled()) return
  try {
    const route = path.split('?')[0]?.slice(0, 500) ?? ''
    if (!route || !route.startsWith('/')) return
    const now = Date.now()
    if (pageSentThisSession >= PAGE_MAX_PER_SESSION) return
    const last = pageSeenAt.get(route)
    if (last !== undefined && now - last < PAGE_DEDUPE_MS) return
    pageSeenAt.set(route, now)
    pageSentThisSession++
    send({
      ...reportBase(now),
      path: route,
      eventKind: 'page_view',
    })
  } catch {
  }
}

export function reportError(
  err: unknown,
  eventKind: ClientEventKind,
  fields: { extra?: ClientEventInput['extra'] } = {},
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
    requestId: corr.requestId,
    traceId: corr.traceId,
    httpStatus: wireStatus ?? undefined,
    extra: fields.extra,
  })
}

let installed = false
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

export function resetClientEventThrottleForTest(): void {
  windowStart = 0
  sentThisWindow = 0
  sentThisSession = 0
  seen.clear()
  funnelSentThisSession = 0
  funnelSeenAt.clear()
  pageSentThisSession = 0
  pageSeenAt.clear()
}
