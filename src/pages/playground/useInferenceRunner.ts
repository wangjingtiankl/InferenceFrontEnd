import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { gatewayFetch, readSSE, GatewayApiError, ApiError } from '@/lib/api'
import { requestWithPolicy } from '@/lib/request-policy'
import { useOrg } from '@/stores/org'
import { classifyCode, explainError } from '@/lib/error-taxonomy'
import type { ErrorKind } from '@/lib/error-taxonomy'
import { MOCK_DEMO_KEY, clamp } from './shared'
import type { ModelRoute } from './shared'

export type InferenceRunParams = {
  deployment: string
  apiKey: string
  modelRoute: ModelRoute
  prompt: string
  stream: boolean
  temperature: number
  maxTokens: number
}

export type InferenceRunnerOptions = {
  deploymentRef: RefObject<HTMLSelectElement | null>
  apiKeyRef: RefObject<HTMLInputElement | null>
  restoreDemoKey: () => void
  resetFollow: () => void
  writeJsonOutput: (j: unknown, setOutput: (v: string) => void) => void
}

export function useInferenceRunner(opts: InferenceRunnerOptions) {
  const { t } = useTranslation()
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const { deploymentRef, apiKeyRef, restoreDemoKey, resetFollow, writeJsonOutput } = opts

  const [output, setOutput] = useState('')
  const [rawEvents, setRawEvents] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [errCode, setErrCode] = useState<string | null>(null)
  const [errStatus, setErrStatus] = useState<number | null>(null)
  // The ONE classification (src/lib/error-taxonomy.ts) rides the return so the
  // display components branch on kind instead of re-deriving a category from
  // rendered strings or the status code.
  const [errKind, setErrKind] = useState<ErrorKind | null>(null)
  const [coldStart, setColdStart] = useState<string | null>(null)
  const [coldStartRemaining, setColdStartRemaining] = useState<number | null>(null)
  const [retryAfter, setRetryAfter] = useState<number | null>(null)
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [showUndo, setShowUndo] = useState(false)
  // streaming feedback — TTFB / total + cursor + auto-follow scroll
  const [ttfbMs, setTtfbMs] = useState<number | null>(null)
  const [totalMs, setTotalMs] = useState<number | null>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const startTimeRef = useRef<number>(0)
  const abortRef = useRef<AbortController | null>(null)
  const coldIntervalRef = useRef<number | null>(null)
  const retryIntervalRef = useRef<number | null>(null)
  const undoTimeoutRef = useRef<number | null>(null)
  const undoRef = useRef<{
    output: string
    rawEvents: string[]
    err: string | null
    errCode: string | null
    errStatus: number | null
    errKind: ErrorKind | null
    ttfbMs: number | null
    totalMs: number | null
  } | null>(null)

  // cleanup timers on unmount — abort too, since key-remount on org switch
  // must cancel any in-flight SSE stream from the previous tenant context.
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      if (coldIntervalRef.current !== null) window.clearInterval(coldIntervalRef.current)
      if (retryIntervalRef.current !== null) window.clearInterval(retryIntervalRef.current)
      if (undoTimeoutRef.current !== null) window.clearTimeout(undoTimeoutRef.current)
    }
  }, [])

  function startColdCountdown(ra: number) {
    setColdStartRemaining(ra)
    if (coldIntervalRef.current !== null) window.clearInterval(coldIntervalRef.current)
    coldIntervalRef.current = window.setInterval(() => {
      setColdStartRemaining((prev) => {
        if (prev === null || prev <= 1) {
          if (coldIntervalRef.current !== null) {
            window.clearInterval(coldIntervalRef.current)
            coldIntervalRef.current = null
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  function clearColdCountdown() {
    if (coldIntervalRef.current !== null) {
      window.clearInterval(coldIntervalRef.current)
      coldIntervalRef.current = null
    }
    setColdStartRemaining(null)
  }

  function startRetryCountdown(ra: number) {
    setRetryAfter(ra)
    setRetryCountdown(ra)
    if (retryIntervalRef.current !== null) window.clearInterval(retryIntervalRef.current)
    retryIntervalRef.current = window.setInterval(() => {
      setRetryCountdown((prev) => {
        if (prev === null || prev <= 1) {
          if (retryIntervalRef.current !== null) {
            window.clearInterval(retryIntervalRef.current)
            retryIntervalRef.current = null
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  function clearRetryCountdown() {
    if (retryIntervalRef.current !== null) {
      window.clearInterval(retryIntervalRef.current)
      retryIntervalRef.current = null
    }
  }

  // Cold + retry display state — reset at run start, on success, and on clear.
  // Clearing a cold hold mid-run is policy-owned (request-policy onColdStartEnd).
  function resetTransientStates() {
    setColdStart(null)
    clearColdCountdown()
    clearRetryCountdown()
    setRetryAfter(null)
    setRetryCountdown(null)
  }

  function handleClear() {
    undoRef.current = { output, rawEvents: [...rawEvents], err, errCode, errStatus, errKind, ttfbMs, totalMs }
    setOutput('')
    setRawEvents([])
    setErr(null)
    setErrCode(null)
    setErrStatus(null)
    setErrKind(null)
    setTtfbMs(null)
    setTotalMs(null)
    setIsStreaming(false)
    resetFollow()
    resetTransientStates()
    setShowUndo(true)
    if (undoTimeoutRef.current !== null) window.clearTimeout(undoTimeoutRef.current)
    undoTimeoutRef.current = window.setTimeout(() => setShowUndo(false), 5000)
  }

  function handleUndo() {
    if (undoRef.current) {
      setOutput(undoRef.current.output)
      setRawEvents(undoRef.current.rawEvents)
      setErr(undoRef.current.err)
      setErrCode(undoRef.current.errCode)
      setErrStatus(undoRef.current.errStatus)
      setErrKind(undoRef.current.errKind)
      setTtfbMs(undoRef.current.ttfbMs)
      setTotalMs(undoRef.current.totalMs)
    }
    setShowUndo(false)
    if (undoTimeoutRef.current !== null) {
      window.clearTimeout(undoTimeoutRef.current)
      undoTimeoutRef.current = null
    }
  }

  async function run({ deployment, apiKey, modelRoute, prompt, stream, temperature, maxTokens }: InferenceRunParams) {
    if (!activeOrgId) {
      setErr(t('playground.errors.noOrg'))
      setErrCode('org.missing')
      setErrStatus(null)
      setErrKind(classifyCode('org.missing').kind)
      return
    }
    if (!deployment.trim()) {
      setErr(t('playground.errors.deploymentRequired'))
      setErrCode('api-gateway.MODEL_FIELD_MISSING')
      setErrStatus(null)
      setErrKind(classifyCode('api-gateway.MODEL_FIELD_MISSING').kind)
      // focus failing field next tick
      window.setTimeout(() => deploymentRef.current?.focus(), 0)
      return
    }
    if (!apiKey.trim()) {
      setErr(t('playground.errors.apiKeyRequired'))
      setErrCode('api-gateway.AUTH_MISSING')
      setErrStatus(null)
      setErrKind(classifyCode('api-gateway.AUTH_MISSING').kind)
      window.setTimeout(() => apiKeyRef.current?.focus(), 0)
      return
    }

    setErr(null)
    setErrCode(null)
    setErrStatus(null)
    setErrKind(null)
    resetTransientStates()
    setOutput('')
    setRawEvents([])
    // streaming feedback timing init
    // oxlint-disable-next-line react/purity -- request-timeline read, never during render
    startTimeRef.current = performance.now()
    setTtfbMs(null)
    setTotalMs(null)
    setIsStreaming(false)
    resetFollow()
    setLoading(true)
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac

    const clampedTemp = clamp(Number(temperature), 0, 2)
    const clampedMax = clamp(Math.floor(Number(maxTokens) || 256), 1, 8192)

    const body =
      modelRoute === 'chat'
        ? { model: deployment.trim(), messages: [{ role: 'user', content: prompt }], stream, temperature: clampedTemp, max_tokens: clampedMax }
        : modelRoute === 'completions'
          ? { model: deployment.trim(), prompt, stream, temperature: clampedTemp, max_tokens: clampedMax }
          : modelRoute === 'embeddings'
            ? { model: deployment.trim(), input: prompt }
            : { model: deployment.trim(), messages: [{ role: 'user', content: prompt }], stream, max_tokens: clampedMax }

    const path =
      modelRoute === 'chat'
        ? '/v1/chat/completions'
        : modelRoute === 'completions'
          ? '/v1/completions'
          : modelRoute === 'embeddings'
            ? '/v1/embeddings'
            : '/v1/messages'

    const doFetch = (signal: AbortSignal) => gatewayFetch(path, apiKey.trim(), body, signal)

    try {
      // Request policy (src/lib/request-policy.ts) owns the §4.3 caller-layer
      // contract: 503 cold-start hold + single abortable retry, 429 countdown
      // arming, and typed errors for non-OK responses. The hooks below are the
      // display side of that contract.
      const res = await requestWithPolicy(doFetch, {
        signal: ac.signal,
        onColdStartHold: (seconds) => {
          setColdStart(t('playground.errors.coldStart'))
          startColdCountdown(seconds)
        },
        onColdStartEnd: () => {
          setColdStart(null)
          clearColdCountdown()
        },
        onRateLimited: (seconds) => {
          if (seconds !== null && Number.isFinite(seconds) && seconds > 0) startRetryCountdown(seconds)
          else {
            setRetryAfter(seconds)
            setRetryCountdown(seconds)
          }
        },
      })

      const ct = res.headers.get('content-type') ?? ''
      const wantsSSE = stream && ct.includes('text/event-stream')

      if (wantsSSE) {
        await consumeSSE(res, startTimeRef.current)
      } else {
        const text = await res.text()
        if (!text) {
          setOutput(t('playground.emptyResponse'))
          // oxlint-disable-next-line react/purity -- request-timeline read, never during render
          const elapsedEmpty = Math.round(performance.now() - startTimeRef.current)
          setTtfbMs(elapsedEmpty)
          setTotalMs(elapsedEmpty)
          return
        }
        try {
          const j = JSON.parse(text) as unknown
          writeJsonOutput(j, setOutput)
          setRawEvents([text])
        } catch {
          setOutput(text)
          setRawEvents([text])
        }
        // oxlint-disable-next-line react/purity -- request-timeline read, never during render
        const elapsed = Math.round(performance.now() - startTimeRef.current)
        setTtfbMs(elapsed)
        setTotalMs(elapsed)
      }
      // success clears transient states
      resetTransientStates()
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setErr(t('playground.errors.aborted'))
        setErrCode('aborted')
        setErrStatus(null)
        setErrKind('unknown')
        return
      }
      if (e instanceof GatewayApiError || e instanceof ApiError) {
        // ONE classification (src/lib/error-taxonomy.ts) — exact/prefix on
        // code, never on rendered strings; message renders with formatApiError
        // semantics (code: message for ApiError, bare message for gateway) —
        // this is the error display's ONE code print; StatusPills renders err
        // as-is and never prefixes errCode. The kind rides the return
        // (errKind) so StatusPills/OutputTerminal branch on it instead of
        // re-deriving a category from rendered strings or the status.
        const x = explainError(e)
        setErrCode(e.code)
        setErrStatus(e.status)
        setErrKind(x.kind)
        if (x.kind === 'cold-start') {
          // if retry already attempted and still 503, surface without second retry
          setErr(`${x.message} ${t('playground.retryAfter', { sec: x.retryAfter ?? 5 })}`)
        } else if (x.kind === 'rate-limit' || x.kind === 'quota') {
          // the retry countdown carries the wait (request-policy onRateLimited)
          setErr(x.message)
        } else {
          setErr(`${x.message}${x.retryAfter != null ? ` ${t('playground.retryAfter', { sec: x.retryAfter })}` : ''}`)
        }
        // focus validation fields if applicable
        if (x.action === 'focus-model-field') window.setTimeout(() => deploymentRef.current?.focus(), 0)
        if (x.action === 'focus-api-key') window.setTimeout(() => apiKeyRef.current?.focus(), 0)
        // Mock 模式下 401 基本是 localStorage 里的历史密钥已随 mock 重启失效 —
        // 直接换上演示密钥，避免 dogfood 首跑卡死在 AUTH_MISSING。
        if (e instanceof GatewayApiError && e.status === 401 && MOCK_DEMO_KEY && apiKey.trim() !== MOCK_DEMO_KEY) {
          restoreDemoKey()
          setErr(t('playground.errors.demoKeyRestored'))
        }
        return
      }
      const msg = e instanceof Error ? e.message : 'Failed'
      setErr(msg)
      setErrCode(null)
      setErrStatus(null)
      setErrKind('unknown')
    } finally {
      setLoading(false)
      setIsStreaming(false)
    }
  }

  async function consumeSSE(res: Response, t0: number) {
    let acc = ''
    let firstChunk = true
    setIsStreaming(true)
    for await (const frame of readSSE(res)) {
      if (abortRef.current?.signal.aborted) break
      if (firstChunk) {
        firstChunk = false
        setTtfbMs(Math.round(performance.now() - t0))
      }
      const data = frame.data
      setRawEvents((prev) => {
        // named frames keep their `event:` line so the events panel shows the
        // wire event type (Anthropic content_block_delta etc.); anonymous
        // frames stay bare payloads
        const next = [...prev, frame.event === 'message' ? data : `event: ${frame.event}\ndata: ${data}`]
        return next.length > 200 ? next.slice(-200) : next
      })
      try {
        const j = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string }; text?: string; message?: { content?: string } }>
          delta?: { text?: string }
          error?: { message?: string }
        }
        if (j.error) {
          acc += `\n[error] ${data}`
          setOutput(acc)
          continue
        }
        const delta =
          j.choices?.[0]?.delta?.content ??
          j.choices?.[0]?.text ??
          j.choices?.[0]?.message?.content ??
          j.delta?.text ??
          ''
        if (delta) {
          acc += delta
          setOutput(acc)
        } else if (data.includes('"error"')) {
          acc += `\n[error] ${data}`
          setOutput(acc)
        }
        // 合法 JSON 但无 delta 的帧（role 预告 / finish_reason / usage）直接跳过，
        // 不能把原始帧倒进回答面板 —— 那是每个流式回答开头都会显示的一坨 JSON。
      } catch {
        acc += data
        setOutput(acc)
      }
    }
    const elapsed = Math.round(performance.now() - t0)
    setTotalMs(elapsed)
    if (firstChunk) setTtfbMs(elapsed)
    setIsStreaming(false)
  }

  return {
    output,
    rawEvents,
    err,
    errCode,
    errStatus,
    errKind,
    coldStart,
    coldStartRemaining,
    retryAfter,
    retryCountdown,
    loading,
    isStreaming,
    ttfbMs,
    totalMs,
    showUndo,
    run,
    abort: () => abortRef.current?.abort(),
    clear: handleClear,
    undo: handleUndo,
  }
}
