// requestWithPolicy error normalization — one wire-error table (api.ts's
// classifyErrorBody) surfaced through the caller-layer policy: unrecognized and
// malformed JSON keep their raw body as the message (finding: the body was
// consumed by res.json() before the text fallback), SaasKit {error:{code}}
// envelopes classify as ApiError and gateway {error:{type,code}} as
// GatewayApiError on BOTH the real gatewayFetch transport and the
// returned-response path, and a typed 503 in either dialect takes the
// cold-start hold → single retry. Plain-object Response doubles serve the true
// body from text() — real Response bodies are single-use (see
// report.test.ts's mockErrorFetch idiom).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, GatewayApiError, gatewayFetch } from '@/lib/api'
import { requestWithPolicy } from '@/lib/request-policy'
import type { RequestPolicyOptions } from '@/lib/request-policy'
import type * as ReportModule from '@/lib/report'

// reportError's 5xx beacon posts through the same mocked fetch the transport
// uses and would consume queued responses — the report subsystem is covered by
// report.test.ts; here it is stubbed so the fetch mock sees exactly the
// transport calls.
vi.mock('@/lib/report', async (importOriginal) => {
  const actual = await importOriginal<typeof ReportModule>()
  return { ...actual, reportError: vi.fn() }
})

function resLike(status: number, body: string, contentType = 'application/json', headers: Record<string, string> = {}): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: `status-${status}`,
    headers: {
      get: (n: string) => (n.toLowerCase() === 'content-type' ? contentType : headers[n.toLowerCase()] ?? null),
    },
    text: async () => body,
  } as unknown as Response
}

function policyOpts() {
  return {
    signal: new AbortController().signal,
    onColdStartHold: vi.fn(),
    onColdStartEnd: vi.fn(),
    onRateLimited: vi.fn(),
  } satisfies RequestPolicyOptions
}

// review's example dialects — same code/message, only the envelope differs
const SAASKIT_400 = '{"error":{"code":"api-gateway.MODEL_FIELD_MISSING","message":"missing model"}}'
const GATEWAY_400 =
  '{"error":{"type":"invalid_request_error","code":"api-gateway.MODEL_FIELD_MISSING","message":"missing model","param":"model"}}'

describe('requestWithPolicy error normalization', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('unrecognized JSON body keeps the raw body as the message', async () => {
    const err = await requestWithPolicy(async () => resLike(502, '{"reason":"runtime unavailable"}'), policyOpts()).catch(
      (e: unknown) => e,
    )
    expect(err).toBeInstanceOf(ApiError)
    expect(err).not.toBeInstanceOf(GatewayApiError)
    const e = err as ApiError
    expect(e.code).toBe('http.502')
    expect(e.message).toBe('{"reason":"runtime unavailable"}')
    expect(e.status).toBe(502)
  })

  it('malformed JSON body keeps the raw body as the message', async () => {
    const err = await requestWithPolicy(async () => resLike(500, '<html>oops</html>'), policyOpts()).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    const e = err as ApiError
    expect(e.code).toBe('http.500')
    expect(e.message).toBe('<html>oops</html>')
  })

  it('raw text body keeps the text as the message', async () => {
    const err = await requestWithPolicy(async () => resLike(502, 'Bad Gateway from proxy', 'text/plain'), policyOpts()).catch(
      (e: unknown) => e,
    )
    expect(err).toBeInstanceOf(ApiError)
    const e = err as ApiError
    expect(e.code).toBe('http.502')
    expect(e.message).toBe('Bad Gateway from proxy')
  })

  it('SaasKit {error:{code}} classifies as ApiError on the real transport and the returned-response path alike', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(resLike(400, SAASKIT_400)) as unknown as typeof fetch
    const viaTransport = await requestWithPolicy((signal) => gatewayFetch('/v1/chat/completions', 'sk-x', {}, signal), policyOpts()).catch(
      (e: unknown) => e,
    )
    expect(viaTransport).toBeInstanceOf(ApiError)
    expect(viaTransport).not.toBeInstanceOf(GatewayApiError)
    expect((viaTransport as ApiError).code).toBe('api-gateway.MODEL_FIELD_MISSING')
    expect((viaTransport as ApiError).message).toBe('missing model')

    const viaResponse = await requestWithPolicy(async () => resLike(400, SAASKIT_400), policyOpts()).catch((e: unknown) => e)
    expect(viaResponse).toBeInstanceOf(ApiError)
    expect((viaResponse as ApiError).code).toBe('api-gateway.MODEL_FIELD_MISSING')
    expect((viaResponse as ApiError).message).toBe('missing model')
  })

  it('gateway {error:{type,code}} classifies as GatewayApiError on the real transport and the returned-response path alike', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(resLike(400, GATEWAY_400)) as unknown as typeof fetch
    const viaTransport = await requestWithPolicy((signal) => gatewayFetch('/v1/chat/completions', 'sk-x', {}, signal), policyOpts()).catch(
      (e: unknown) => e,
    )
    expect(viaTransport).toBeInstanceOf(GatewayApiError)
    expect((viaTransport as GatewayApiError).type).toBe('invalid_request_error')
    expect((viaTransport as GatewayApiError).code).toBe('api-gateway.MODEL_FIELD_MISSING')

    const viaResponse = await requestWithPolicy(async () => resLike(400, GATEWAY_400), policyOpts()).catch((e: unknown) => e)
    expect(viaResponse).toBeInstanceOf(GatewayApiError)
    expect((viaResponse as GatewayApiError).code).toBe('api-gateway.MODEL_FIELD_MISSING')
  })

  it('a SaasKit-shape 503 takes the cold-start hold and the single retry like the gateway dialect', async () => {
    vi.useFakeTimers()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(resLike(503, '{"error":{"code":"upstream.WARMING","message":"warming"}}', 'application/json', { 'retry-after': '1' }))
      .mockResolvedValueOnce(resLike(503, '{"error":{"code":"upstream.WARMING","message":"warming"}}'))
    globalThis.fetch = fetchMock as unknown as typeof fetch
    const opts = policyOpts()

    const p = requestWithPolicy((signal) => gatewayFetch('/v1/chat/completions', 'sk-x', {}, signal), opts).catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(0)
    expect(opts.onColdStartHold).toHaveBeenCalledWith(1)
    await vi.advanceTimersByTimeAsync(1000)
    const err = await p

    expect(fetchMock).toHaveBeenCalledTimes(2) // exactly one retry
    expect(opts.onColdStartHold).toHaveBeenCalledTimes(1) // second 503 surfaces typed, no second hold
    expect(opts.onColdStartEnd).toHaveBeenCalled()
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).status).toBe(503)
  })
})
