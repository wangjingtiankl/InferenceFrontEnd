
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  reportClientEvent,
  reportError,
  reportFunnelStep,
  reportPageView,
  installGlobalErrorReporters,
  resetClientEventThrottleForTest,
} from '@/lib/report'
import { apiFetch, ApiError, gatewayFetch } from '@/lib/api'
import { ACTIVE_ORG_KEY } from '@/lib/constants'
import { mockFetchError, mockFetchOk, stubResponse } from '@/test/fetch-stub'

const ORG = '11111111-2222-4333-8444-555555555555'
const origFetch = globalThis.fetch

function beaconCalls(fetchMock: Mock): unknown[] {
  return fetchMock.mock.calls
    .filter((c) => String(c[0]).includes('/observability/client-events'))
    .map((c) => JSON.parse(String((c[1] as RequestInit).body)) as unknown)
}

function payloadStrings(body: Record<string, unknown>): string {
  const out: string[] = []
  for (const v of Object.values(body)) {
    if (typeof v === 'string') out.push(v)
    else if (v !== null && typeof v === 'object') {
      for (const w of Object.values(v)) if (typeof w === 'string') out.push(w)
    }
  }
  return out.join('\n')
}

beforeEach(() => {
  vi.stubEnv('VITE_MOCK', '')
  resetClientEventThrottleForTest()
  localStorage.clear()
})

afterEach(() => {
  globalThis.fetch = origFetch
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('reportClientEvent', () => {
  it('POSTs the event with eventId/kind/orgId/path and swallows transport failure', async () => {
    localStorage.setItem(ACTIVE_ORG_KEY, ORG)
    const fetchMock = mockFetchOk(202)
    globalThis.fetch = fetchMock as unknown as typeof fetch

    reportClientEvent({ eventKind: 'window_error', message: 'boom', stack: 'at x' })
    const calls = beaconCalls(fetchMock)
    expect(calls).toHaveLength(1)
    const body = calls[0] as Record<string, unknown>
    expect(body.eventId).toBeTruthy()
    expect(body.eventKind).toBe('window_error')
    expect(body.message).toBe('boom')
    expect(body.orgId).toBe(ORG)
    expect(body.path).toBe('/')
    expect(body.occurredAtMs).toBeTypeOf('number')
    expect(body.appVersion).toBeTypeOf('string')
    expect(body.buildId).toBeUndefined()

    const init = fetchMock.mock.calls[0]![1] as RequestInit
    expect(init.keepalive).toBe(true)
    expect(init.credentials).toBe('omit')

    fetchMock.mockRejectedValue(new TypeError('network down'))
    expect(() => reportClientEvent({ eventKind: 'api_error', message: 'm2' })).not.toThrow()
  })

  it('dedups the same (kind, message) inside a window', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportClientEvent({ eventKind: 'api_error', message: 'same' })
    reportClientEvent({ eventKind: 'api_error', message: 'same' })
    reportClientEvent({ eventKind: 'api_error', message: 'different' })
    expect(beaconCalls(fetchMock)).toHaveLength(2)
  })

  it('caps at 20 events per window — a crash loop cannot storm the endpoint', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    for (let i = 0; i < 30; i++) {
      reportClientEvent({ eventKind: 'window_error', message: `distinct-${i}` })
    }
    expect(beaconCalls(fetchMock)).toHaveLength(20)
  })

  it('drops a non-uuid orgId rather than sending a guaranteed 400', () => {
    localStorage.setItem(ACTIVE_ORG_KEY, 'not-a-uuid')
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportClientEvent({ eventKind: 'api_error', message: 'm' })
    const body = beaconCalls(fetchMock)[0] as Record<string, unknown>
    expect(body.orgId).toBeUndefined()
  })

  it('prefers navigator.sendBeacon (Blob + json type) over fetch', () => {
    const beacon = vi.fn().mockReturnValue(true)
    Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: beacon })
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    try {
      reportClientEvent({ eventKind: 'window_error', message: 'beacon-path' })
      expect(beacon).toHaveBeenCalledTimes(1)
      const [url, blob] = beacon.mock.calls[0]! as [string, Blob]
      expect(String(url)).toContain('/observability/client-events')
      expect(blob).toBeInstanceOf(Blob)
      expect(blob.type).toBe('application/json')
      expect(beaconCalls(fetchMock)).toHaveLength(0)
    } finally {
      delete (navigator as unknown as Record<string, unknown>).sendBeacon
    }
  })

  it('falls back to fetch+keepalive when sendBeacon refuses the payload', () => {
    Object.defineProperty(navigator, 'sendBeacon', {
      configurable: true,
      value: vi.fn().mockReturnValue(false),
    })
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    try {
      reportClientEvent({ eventKind: 'api_error', message: 'fb' })
      expect(beaconCalls(fetchMock)).toHaveLength(1)
    } finally {
      delete (navigator as unknown as Record<string, unknown>).sendBeacon
    }
  })

  it('caps at 50 events per session even across windows', () => {
    vi.useFakeTimers()
    try {
      const fetchMock = mockFetchOk()
      globalThis.fetch = fetchMock as unknown as typeof fetch
      for (let w = 0; w < 4; w++) {
        for (let i = 0; i < 20; i++) {
          reportClientEvent({ eventKind: 'window_error', message: `w${w}-${i}` })
        }
        vi.setSystemTime(Date.now() + 61_000)
      }
      expect(beaconCalls(fetchMock)).toHaveLength(50)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('reportError', () => {
  it('picks up duck-typed requestId/traceId/status (ApiError-shaped)', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    const err = Object.assign(new Error('gone'), {
      name: 'ApiError',
      requestId: 'req-1',
      traceId: 'tr-1',
      status: 502,
    })
    reportError(err, 'unhandled_rejection')
    const body = beaconCalls(fetchMock)[0] as Record<string, unknown>
    expect(body.requestId).toBe('req-1')
    expect(body.traceId).toBe('tr-1')
    expect(body.httpStatus).toBe(502)
    expect(body.message).toBe('ApiError: gone')
  })
})

describe('installGlobalErrorReporters', () => {
  it('reports window error and unhandledrejection events', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    installGlobalErrorReporters()

    const errEvent = new Event('error') as ErrorEvent
    Object.defineProperty(errEvent, 'message', { value: 'uncaught!' })
    Object.defineProperty(errEvent, 'error', { value: new Error('uncaught!') })
    window.dispatchEvent(errEvent)

    const rejEvent = new Event('unhandledrejection') as PromiseRejectionEvent
    Object.defineProperty(rejEvent, 'reason', { value: new Error('lost promise') })
    window.dispatchEvent(rejEvent)

    const bodies = beaconCalls(fetchMock) as Record<string, unknown>[]
    expect(bodies).toHaveLength(2)
    expect(bodies.map((b) => b.eventKind).sort()).toEqual(['unhandled_rejection', 'window_error'])
  })
})

describe('apiFetch correlation capture', () => {
  it('ApiError carries x-request-id + x-trace-id off the response headers', async () => {
    globalThis.fetch = mockFetchError(
      { error: { code: 'cp.BOOM', message: 'broke' } },
      500,
      { 'content-type': 'application/json', 'x-request-id': 'req-9', 'x-trace-id': 'tr-9' },
    ) as unknown as typeof fetch
    const err = (await apiFetch('/deployments', { params: { orgId: ORG } }).catch((e) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.requestId).toBe('req-9')
    expect(err.traceId).toBe('tr-9')
  })

  it('error.request_id in the body wins over the header', async () => {
    globalThis.fetch = mockFetchError(
      { error: { type: 'api_error', code: 'api-gateway.UPSTREAM_ERROR', message: 'x', request_id: 'req-body' } },
      502,
      { 'content-type': 'application/json', 'x-request-id': 'req-hdr' },
    ) as unknown as typeof fetch
    const err = (await apiFetch('/v1/x').catch((e) => e)) as ApiError
    expect(err.requestId).toBe('req-body')
  })

  it('a 5xx response auto-reports an api_error event; a 4xx does not', async () => {
    const fetchMock = mockFetchError(
      { error: { code: 'cp.DOWN', message: 'gone' } },
      503,
      { 'content-type': 'application/json', 'x-request-id': 'req-5' },
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch
    await apiFetch('/deployments').catch(() => {})
    const bodies = beaconCalls(fetchMock) as Record<string, unknown>[]
    expect(bodies).toHaveLength(1)
    expect(bodies[0]!.eventKind).toBe('api_error')
    expect(bodies[0]!.requestId).toBe('req-5')
    expect(bodies[0]!.httpStatus).toBe(503)

    resetClientEventThrottleForTest()
    const fetch4xx = mockFetchError(
      { error: { code: 'cp.NOT_FOUND', message: 'nope' } },
      404,
      { 'content-type': 'application/json' },
    )
    globalThis.fetch = fetch4xx as unknown as typeof fetch
    await apiFetch('/deployments').catch(() => {})
    expect(beaconCalls(fetch4xx)).toHaveLength(0)
  })

  it('a network-level fetch throw reports and rethrows', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    globalThis.fetch = fetchMock as unknown as typeof fetch
    await expect(apiFetch('/deployments')).rejects.toThrow('Failed to fetch')
    const bodies = beaconCalls(fetchMock) as Record<string, unknown>[]
    expect(bodies).toHaveLength(1)
    expect(bodies[0]!.eventKind).toBe('api_error')
    expect((bodies[0]!.extra as Record<string, unknown>).endpoint).toBe('/deployments')
  })
})

describe('wire errors never beacon response text', () => {
  it('an unrecognized-JSON 5xx body shows in display but never reaches the beacon payload', async () => {
    const BODY = '{"prompt":"TOP_SECRET_PROMPT_42"}'
    const fetchMock = vi.fn().mockResolvedValue(stubResponse(BODY, { status: 502 }))
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const err = (await gatewayFetch('/v1/chat/completions', 'sk-x', {}).catch((e: unknown) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.message).toBe(BODY)

    const bodies = beaconCalls(fetchMock) as Record<string, unknown>[]
    expect(bodies).toHaveLength(1)
    expect(bodies[0]!.httpStatus).toBe(502)
    expect(String(bodies[0]!.message)).toContain('http.502')
    expect(payloadStrings(bodies[0]!)).not.toContain('TOP_SECRET_PROMPT_42')
  })

  it('a typed wire error beacons the fixed label, never its message or stack', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportError(
      new ApiError({ code: 'cp.UPSTREAM', message: 'upstream echoed {"answer":"secret"}', status: 500 }),
      'api_error',
    )
    const body = beaconCalls(fetchMock)[0] as Record<string, unknown>
    expect(body.message).toBe('ApiError: cp.UPSTREAM (HTTP 500)')
    expect(body.stack).toBeUndefined()
    expect(body.httpStatus).toBe(500)
    expect(payloadStrings(body)).not.toContain('secret')
  })

  it('a client-side error still beacons its message and stack', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportError(new Error('render blew up'), 'error_boundary')
    const body = beaconCalls(fetchMock)[0] as Record<string, unknown>
    expect(body.message).toBe('Error: render blew up')
    expect(typeof body.stack).toBe('string')
  })
})

describe('reportFunnelStep', () => {
  it('lands the step anonymously — label in extra.step, no orgId', () => {
    localStorage.setItem(ACTIVE_ORG_KEY, ORG)
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportFunnelStep('calculator_view')
    const bodies = beaconCalls(fetchMock) as Record<string, unknown>[]
    expect(bodies).toHaveLength(1)
    expect(bodies[0]!.eventKind).toBe('funnel_step')
    expect((bodies[0]!.extra as Record<string, unknown>).step).toBe('calculator_view')
    expect(bodies[0]!.orgId).toBeUndefined()
    expect(bodies[0]!.message).toBeUndefined()
    expect(bodies[0]!.path).toBe('/')
    expect(bodies[0]!.eventId).toBeTruthy()
  })

  it('collapses the same step inside the dedupe window but keeps distinct steps', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportFunnelStep('calculator_view')
    reportFunnelStep('calculator_view')
    reportFunnelStep('calculator_click_pricing')
    const bodies = beaconCalls(fetchMock) as Record<string, unknown>[]
    expect(bodies).toHaveLength(2)
    expect(bodies.map((b) => (b.extra as Record<string, unknown>).step)).toEqual([
      'calculator_view',
      'calculator_click_pricing',
    ])

    vi.useFakeTimers()
    try {
      vi.setSystemTime(Date.now() + 3_000)
      reportFunnelStep('calculator_view')
      expect(beaconCalls(fetchMock)).toHaveLength(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a saturated error budget still leaves the funnel counting', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    for (let i = 0; i < 25; i++) {
      reportClientEvent({ eventKind: 'window_error', message: `boom-${i}` })
    }
    expect(beaconCalls(fetchMock)).toHaveLength(20)
    reportFunnelStep('calculator_view')
    expect(beaconCalls(fetchMock)).toHaveLength(21)
  })

  it('funnel steps never starve error reports', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportFunnelStep('calculator_view')
    reportFunnelStep('calculator_click_pricing')
    reportFunnelStep('calculator_click_uses')
    reportClientEvent({ eventKind: 'api_error', message: 'after funnel' })
    const bodies = beaconCalls(fetchMock) as Record<string, unknown>[]
    expect(bodies).toHaveLength(4)
    expect(bodies[3]!.eventKind).toBe('api_error')
  })

  it('is a no-op under VITE_MOCK — a demo session is not a data point', () => {
    vi.stubEnv('VITE_MOCK', 'true')
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportFunnelStep('calculator_view')
    expect(beaconCalls(fetchMock)).toHaveLength(0)
  })
})

describe('reportPageView', () => {
  it('a route switch lands one page_view — route-level path, no identity, no error fields', () => {
    localStorage.setItem(ACTIVE_ORG_KEY, ORG)
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportPageView('/deployments?tab=logs&org=11111111-2222-4333-8444-555555555555')
    const bodies = beaconCalls(fetchMock) as Record<string, unknown>[]
    expect(bodies).toHaveLength(1)
    const body = bodies[0]!
    expect(body.eventKind).toBe('page_view')
    expect(body.path).toBe('/deployments')
    expect(body.eventId).toBeTruthy()
    expect(body.occurredAtMs).toBeTypeOf('number')
    expect(body.userAgent).toBeTypeOf('string')
    expect(body.appVersion).toBeTypeOf('string')
    expect(payloadStrings(body)).not.toContain('tab=logs')
    expect(payloadStrings(body)).not.toContain('555555555555')
    for (const k of ['orgId', 'message', 'stack', 'requestId', 'traceId', 'httpStatus', 'extra'])
      expect(body[k]).toBeUndefined()
    expect(Object.keys(body).sort()).toEqual(
      ['appVersion', 'eventId', 'eventKind', 'occurredAtMs', 'path', 'userAgent'])
    reportPageView('')
    reportPageView('models')
    expect(beaconCalls(fetchMock)).toHaveLength(1)
  })

  it('the same path inside the dedupe window collapses; a later revisit counts again', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportPageView('/models')
    reportPageView('/models')
    expect(beaconCalls(fetchMock)).toHaveLength(1)
    reportPageView('/datasets')
    expect(beaconCalls(fetchMock)).toHaveLength(2)
    vi.useFakeTimers()
    try {
      vi.setSystemTime(Date.now() + 3_000)
      reportPageView('/models')
      expect(beaconCalls(fetchMock)).toHaveLength(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a saturated error budget does not silence page views', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    for (let i = 0; i < 25; i++) reportClientEvent({ eventKind: 'window_error', message: `boom-${i}` })
    expect(beaconCalls(fetchMock)).toHaveLength(20)
    reportPageView('/dashboard')
    const bodies = beaconCalls(fetchMock) as Record<string, unknown>[]
    expect(bodies).toHaveLength(21)
    expect(bodies[20]!.eventKind).toBe('page_view')
  })

  it('page views never starve error reports', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportPageView('/dashboard')
    reportPageView('/models')
    reportPageView('/datasets')
    reportClientEvent({ eventKind: 'api_error', message: 'after page views' })
    const bodies = beaconCalls(fetchMock) as Record<string, unknown>[]
    expect(bodies).toHaveLength(4)
    expect(bodies[3]!.eventKind).toBe('api_error')
  })

  it('caps at 200 page views per session', () => {
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    for (let i = 0; i < 250; i++) reportPageView(`/p${i}`)
    expect(beaconCalls(fetchMock)).toHaveLength(200)
  })

  it('is a no-op under VITE_MOCK — a demo session is not a data point', () => {
    vi.stubEnv('VITE_MOCK', 'true')
    const fetchMock = mockFetchOk()
    globalThis.fetch = fetchMock as unknown as typeof fetch
    reportPageView('/dashboard')
    expect(beaconCalls(fetchMock)).toHaveLength(0)
  })
})

describe('the page-view beacon is mounted inside the console gate', () => {
  it('reports the router pathname from inside <Protected>', () => {
    const src = readFileSync(join(import.meta.dirname, '..', 'App.tsx'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')
    const g = src.indexOf('<Protected>')
    expect(src.slice(g, src.indexOf('</Protected>'))).toContain('<PageViewBeacon />')
    expect(src).toContain('reportPageView(pathname)')
  })
})
