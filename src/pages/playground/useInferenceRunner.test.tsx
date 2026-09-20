// useInferenceRunner — the SSE run state machine. Asserts the preflight error
// contract, the cold-start hold→retry-once flow (fake timers), the abort path
// during the hold, 429 → retry countdown, non-stream JSON output, and SSE delta
// accumulation. gatewayFetch is mocked; readSSE/GatewayApiError stay real.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { gatewayFetch, GatewayApiError } from '@/lib/api'
import { renderHook, seedOrg, resetOrg } from '../testkit'
import { useInferenceRunner } from './useInferenceRunner'
import type { InferenceRunParams } from './useInferenceRunner'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return { ...actual, gatewayFetch: vi.fn() }
})

const PARAMS: InferenceRunParams = {
  deployment: 'dep-1',
  apiKey: 'sk-abcdefghijklmnop',
  modelRoute: 'chat',
  prompt: 'hi',
  stream: false,
  temperature: 0.7,
  maxTokens: 256,
}

function fakeHeaders(map: Record<string, string> = {}) {
  return { get: (k: string) => map[k.toLowerCase()] ?? null }
}

function jsonResponse(text: string, status = 200, headers: Record<string, string> = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: fakeHeaders({ 'content-type': 'application/json', ...headers }),
    text: async () => text,
    clone: () => ({ json: async () => JSON.parse(text) }),
  } as unknown as Response
}

function sseResponse(frames: string[]) {
  const enc = new TextEncoder()
  const chunks = frames.map((f) => enc.encode(`data: ${f}\n\n`))
  let i = 0
  return {
    status: 200,
    ok: true,
    headers: fakeHeaders({ 'content-type': 'text/event-stream' }),
    body: {
      getReader: () => ({
        read: async () => (i < chunks.length ? { done: false, value: chunks[i++] } : { done: true, value: undefined }),
        releaseLock: () => {},
      }),
    },
  } as unknown as Response
}

// named-frame variant — Anthropic /v1/messages style (`event: x\ndata: y\n\n`)
function sseNamedResponse(frames: Array<[event: string, data: string]>) {
  const enc = new TextEncoder()
  const chunks = frames.map(([e, d]) => enc.encode(`event: ${e}\ndata: ${d}\n\n`))
  let i = 0
  return {
    status: 200,
    ok: true,
    headers: fakeHeaders({ 'content-type': 'text/event-stream' }),
    body: {
      getReader: () => ({
        read: async () => (i < chunks.length ? { done: false, value: chunks[i++] } : { done: true, value: undefined }),
        releaseLock: () => {},
      }),
    },
  } as unknown as Response
}

function coldStartError() {
  return new GatewayApiError({ type: 'api_error', message: 'warming', code: 'api-gateway.COLD_START', param: null, retry_after: 5 }, 503, 5)
}

function setup() {
  return renderHook(() =>
    useInferenceRunner({
      deploymentRef: { current: null },
      apiKeyRef: { current: null },
      restoreDemoKey: vi.fn(),
      resetFollow: vi.fn(),
      writeJsonOutput: (_j: unknown, setOutput: (v: string) => void) => setOutput('[json]'),
    }),
  )
}

describe('useInferenceRunner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetOrg()
    seedOrg()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('preflight: no org → org.missing, no fetch', async () => {
    resetOrg()
    const { result } = setup()
    await act(async () => {
      await result.current.run(PARAMS)
    })
    expect(result.current.errCode).toBe('org.missing')
    expect(gatewayFetch).not.toHaveBeenCalled()
  })

  it('preflight: missing deployment → MODEL_FIELD_MISSING, missing key → AUTH_MISSING', async () => {
    const { result } = setup()
    await act(async () => {
      await result.current.run({ ...PARAMS, deployment: ' ' })
    })
    expect(result.current.errCode).toBe('api-gateway.MODEL_FIELD_MISSING')

    await act(async () => {
      await result.current.run({ ...PARAMS, apiKey: '' })
    })
    expect(result.current.errCode).toBe('api-gateway.AUTH_MISSING')
    expect(gatewayFetch).not.toHaveBeenCalled()
  })

  it('non-stream success: writeJsonOutput renders, timings set, loading settles', async () => {
    vi.mocked(gatewayFetch).mockResolvedValue(jsonResponse('{"choices":[{"message":{"content":"hi"}}]}'))
    const { result } = setup()

    await act(async () => {
      await result.current.run(PARAMS)
    })

    expect(result.current.output).toBe('[json]')
    expect(result.current.loading).toBe(false)
    expect(result.current.ttfbMs).not.toBeNull()
    expect(result.current.totalMs).not.toBeNull()
    expect(result.current.err).toBeNull()
  })

  it('cold start: holds Retry-After seconds, retries once, clears cold state', async () => {
    vi.useFakeTimers()
    vi.mocked(gatewayFetch).mockRejectedValueOnce(
      new GatewayApiError({ type: 'api_error', message: 'warming', code: 'api-gateway.COLD_START', param: null, retry_after: 5 }, 503, 5),
    )
    vi.mocked(gatewayFetch).mockResolvedValueOnce(jsonResponse('{"ok":true}'))
    const { result } = setup()

    let settled = false
    let p!: Promise<void>
    act(() => {
      p = result.current.run(PARAMS).then(() => {
        settled = true
      })
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(result.current.coldStart).toBe('playground.errors.coldStart')
    expect(result.current.coldStartRemaining).toBe(5)
    expect(settled).toBe(false)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
      await p
    })

    expect(gatewayFetch).toHaveBeenCalledTimes(2)
    expect(result.current.coldStart).toBeNull()
    expect(result.current.coldStartRemaining).toBeNull()
    expect(result.current.output).toBe('[json]')
    expect(result.current.loading).toBe(false)
  })

  it('abort during the cold-start hold surfaces aborted and never retries', async () => {
    vi.useFakeTimers()
    vi.mocked(gatewayFetch).mockRejectedValue(
      new GatewayApiError({ type: 'api_error', message: 'warming', code: 'api-gateway.COLD_START', param: null, retry_after: 30 }, 503, 30),
    )
    const { result } = setup()

    let p!: Promise<void>
    act(() => {
      p = result.current.run(PARAMS)
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(result.current.coldStart).not.toBeNull()

    act(() => {
      result.current.abort()
    })
    await act(async () => {
      await p
    })

    expect(result.current.errCode).toBe('aborted')
    expect(gatewayFetch).toHaveBeenCalledTimes(1)
  })

  it('429 response parses Retry-After into the retry countdown', async () => {
    vi.mocked(gatewayFetch).mockResolvedValue(jsonResponse('{"error":{"code":"api-gateway.TOKEN_RATE_LIMITED"}}', 429, { 'retry-after': '7' }))
    const { result } = setup()

    await act(async () => {
      await result.current.run(PARAMS)
    })

    expect(result.current.errCode).toBe('api-gateway.TOKEN_RATE_LIMITED')
    expect(result.current.errStatus).toBe(429)
    expect(result.current.retryAfter).toBe(7)
    expect(result.current.retryCountdown).toBe(7)
  })

  it('SSE stream accumulates deltas into output and rawEvents', async () => {
    vi.mocked(gatewayFetch).mockResolvedValue(
      sseResponse(['{"choices":[{"delta":{"content":"Hello"}}]}', '{"choices":[{"delta":{"content":" world"}}]}', '[DONE]']),
    )
    const { result } = setup()

    await act(async () => {
      await result.current.run({ ...PARAMS, stream: true })
    })

    expect(result.current.output).toBe('Hello world')
    expect(result.current.rawEvents).toHaveLength(2)
    expect(result.current.isStreaming).toBe(false)
    expect(result.current.totalMs).not.toBeNull()
    expect(result.current.err).toBeNull()
  })

  it('SSE named-event frames accumulate output and record the event type in rawEvents', async () => {
    vi.mocked(gatewayFetch).mockResolvedValue(
      sseNamedResponse([
        ['message_start', '{"type":"message_start"}'],
        ['content_block_delta', '{"type":"content_block_delta","delta":{"text":"Hello"}}'],
        ['content_block_delta', '{"type":"content_block_delta","delta":{"text":" world"}}'],
        ['message_stop', '{"type":"message_stop"}'],
      ]),
    )
    const { result } = setup()

    await act(async () => {
      await result.current.run({ ...PARAMS, stream: true })
    })

    expect(result.current.output).toBe('Hello world')
    expect(result.current.rawEvents).toHaveLength(4)
    expect(result.current.rawEvents[0]).toBe('event: message_start\ndata: {"type":"message_start"}')
    expect(result.current.rawEvents[1]).toBe('event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"text":"Hello"}}')
    expect(result.current.isStreaming).toBe(false)
    expect(result.current.err).toBeNull()
  })
})
