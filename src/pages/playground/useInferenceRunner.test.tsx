// useInferenceRunner — the SSE run state machine. Asserts the preflight error
// contract, the cold-start hold→retry-once flow (fake timers), the abort path
// during the hold, 429 → retry countdown, non-stream JSON output, and SSE delta
// accumulation. Also pins the ONE-classification contract (2026-11-15: the
// display components re-derived categories from rendered strings and statuses,
// which mislabeled the 429 QUOTA_EXCEEDED balance refusal as token throttling):
// errKind rides the return from src/lib/error-taxonomy.ts — quota stays quota
// even on a 429. gatewayFetch is mocked; readSSE/GatewayApiError stay real.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { gatewayFetch, GatewayApiError } from '@/lib/api'
import { formatJsonPretty } from '@/lib/format'
import { renderHook, seedOrg, resetOrg } from '@/test/testkit'
import { sseResponse, stubResponse } from '@/test/fetch-stub'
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

function setup() {
  return renderHook(() =>
    useInferenceRunner({
      deploymentRef: { current: null },
      apiKeyRef: { current: null },
      restoreDemoKey: vi.fn(),
      resetFollow: vi.fn(),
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
    expect(result.current.errKind).toBe('validation')
    expect(gatewayFetch).not.toHaveBeenCalled()
  })

  it('preflight: missing deployment → MODEL_FIELD_MISSING, missing key → AUTH_MISSING', async () => {
    const { result } = setup()
    await act(async () => {
      await result.current.run({ ...PARAMS, deployment: ' ' })
    })
    expect(result.current.errCode).toBe('api-gateway.MODEL_FIELD_MISSING')
    expect(result.current.errKind).toBe('validation')

    await act(async () => {
      await result.current.run({ ...PARAMS, apiKey: '' })
    })
    expect(result.current.errCode).toBe('api-gateway.AUTH_MISSING')
    expect(result.current.errKind).toBe('auth')
    expect(gatewayFetch).not.toHaveBeenCalled()
  })

  it('non-stream success: formats JSON output, timings set, loading settles', async () => {
    vi.mocked(gatewayFetch).mockResolvedValue(stubResponse('{"choices":[{"message":{"content":"hi"}}]}'))
    const { result } = setup()

    await act(async () => {
      await result.current.run(PARAMS)
    })

    expect(result.current.output).toBe(formatJsonPretty({ choices: [{ message: { content: 'hi' } }] }))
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
    vi.mocked(gatewayFetch).mockResolvedValueOnce(stubResponse('{"ok":true}'))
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
    expect(result.current.output).toBe(formatJsonPretty({ ok: true }))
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
    expect(result.current.errKind).toBe('unknown')
    expect(gatewayFetch).toHaveBeenCalledTimes(1)
  })

  it('429 response parses Retry-After into the retry countdown', async () => {
    vi.mocked(gatewayFetch).mockResolvedValue(
      stubResponse('{"error":{"code":"api-gateway.TOKEN_RATE_LIMITED"}}', { status: 429, headers: { 'retry-after': '7' } }),
    )
    const { result } = setup()

    await act(async () => {
      await result.current.run(PARAMS)
    })

    expect(result.current.errCode).toBe('api-gateway.TOKEN_RATE_LIMITED')
    expect(result.current.errStatus).toBe(429)
    expect(result.current.errKind).toBe('rate-limit')
    expect(result.current.retryAfter).toBe(7)
    expect(result.current.retryCountdown).toBe(7)
  })

  it('429 QUOTA_EXCEEDED is the balance refusal: kind quota, never rate-limit', async () => {
    // api-gateway.QUOTA_EXCEEDED answers 429 (frontend-contract §4.2) — the
    // old status-based pill derivation rendered it as TOKEN_RATE_LIMITED.
    vi.mocked(gatewayFetch).mockResolvedValue(
      stubResponse('{"error":{"code":"api-gateway.QUOTA_EXCEEDED"}}', { status: 429, headers: { 'retry-after': '7' } }),
    )
    const { result } = setup()

    await act(async () => {
      await result.current.run(PARAMS)
    })

    expect(result.current.errCode).toBe('api-gateway.QUOTA_EXCEEDED')
    expect(result.current.errStatus).toBe(429)
    expect(result.current.errKind).toBe('quota')
    // the countdown arms for the 429 regardless of which kind it carries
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
      sseResponse([
        { event: 'message_start', data: '{"type":"message_start"}' },
        { event: 'content_block_delta', data: '{"type":"content_block_delta","delta":{"text":"Hello"}}' },
        { event: 'content_block_delta', data: '{"type":"content_block_delta","delta":{"text":" world"}}' },
        { event: 'message_stop', data: '{"type":"message_stop"}' },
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
