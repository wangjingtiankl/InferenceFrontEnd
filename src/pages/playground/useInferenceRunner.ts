import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { gatewayFetch, readSSE, GatewayApiError, ApiError } from '@/lib/api'
import { useOrg } from '@/stores/org'
import type { GatewayError } from '@/types/api'
import { MOCK_DEMO_KEY, clamp, errText } from './shared'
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

  function handleClear() {
    undoRef.current = { output, rawEvents: [...rawEvents], err, errCode, errStatus, ttfbMs, totalMs }
    setOutput('')
    setRawEvents([])
    setErr(null)
    setErrCode(null)
    setErrStatus(null)
    setTtfbMs(null)
    setTotalMs(null)
    setIsStreaming(false)
    resetFollow()
    setColdStart(null)
    clearColdCountdown()
    clearRetryCountdown()
    setRetryAfter(null)
    setRetryCountdown(null)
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
      return
    }
    if (!deployment.trim()) {
      setErr(t('playground.errors.deploymentRequired'))
      setErrCode('api-gateway.MODEL_FIELD_MISSING')
      setErrStatus(null)
      // focus failing field next tick
      window.setTimeout(() => deploymentRef.current?.focus(), 0)
      return
    }
    if (!apiKey.trim()) {
      setErr(t('playground.errors.apiKeyRequired'))
      setErrCode('api-gateway.AUTH_MISSING')
      setErrStatus(null)
      window.setTimeout(() => apiKeyRef.current?.focus(), 0)
      return
    }

    setErr(null)
    setErrCode(null)
    setErrStatus(null)
    setColdStart(null)
    clearColdCountdown()
    clearRetryCountdown()
    setRetryAfter(null)
    setRetryCountdown(null)
    setOutput('')
    setRawEvents([])
    // streaming feedback timing init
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
      let res: Response
      try {
        res = await doFetch(ac.signal)
      } catch (e) {
        if (e instanceof GatewayApiError && e.status === 503) {
          const ra = Number.isFinite(e.retryAfter as number) && (e.retryAfter as number) > 0 ? (e.retryAfter as number) : 5
          const holdMs = ra * 1000
          setColdStart(t('playground.errors.coldStart'))
          startColdCountdown(ra)
          await new Promise<void>((resolve, reject) => {
            const timeoutId = setTimeout(resolve, holdMs)
            ac.signal.addEventListener(
              'abort',
              () => {
                clearTimeout(timeoutId)
                reject(new DOMException('Aborted', 'AbortError'))
              },
              { once: true },
            )
          })
          if (ac.signal.aborted) throw new DOMException('Aborted', 'AbortError')
          // retry once
          res = await doFetch(ac.signal)
          setColdStart(null)
          clearColdCountdown()
        } else {
          throw e
        }
      }

      // non-thrown 503/429 (non-JSON body) — handle status directly
      if (res.status === 503) {
        const raRaw = Number(res.headers.get('Retry-After') ?? '5')
        const retryAfterVal = Number.isFinite(raRaw) && raRaw > 0 ? raRaw : 5
        const holdMs = retryAfterVal * 1000
        setColdStart(t('playground.errors.coldStart'))
        startColdCountdown(retryAfterVal)
        await new Promise<void>((resolve, reject) => {
          const timeoutId = setTimeout(resolve, holdMs)
          ac.signal.addEventListener(
            'abort',
            () => {
              clearTimeout(timeoutId)
              reject(new DOMException('Aborted', 'AbortError'))
            },
            { once: true },
          )
        })
        if (ac.signal.aborted) throw new DOMException('Aborted', 'AbortError')
        res = await doFetch(ac.signal)
        setColdStart(null)
        clearColdCountdown()
      }

      if (res.status === 429) {
        const raHeader = res.headers.get('Retry-After')
        const ra = raHeader ? Number(raHeader) : null
        const parsedRa = ra !== null && Number.isFinite(ra) && ra > 0 ? ra : null
        let code = 'api-gateway.TOKEN_RATE_LIMITED'
        try {
          const j = (await res.clone().json()) as { error?: { code?: string } }
          if (j?.error?.code) code = j.error.code
        } catch {
          // ignore
        }
        throw new GatewayApiError(
          { type: 'rate_limit_error', message: t('playground.errors.rateLimited', { sec: parsedRa ?? '?' }), code, param: null, retry_after: parsedRa },
          429,
          parsedRa,
        )
      }

      if (!res.ok) {
        const ct = res.headers.get('content-type') ?? ''
        if (ct.includes('application/json')) {
          const j = (await res.clone().json().catch(() => null)) as unknown
          if (j && typeof j === 'object' && j !== null && 'error' in j) {
            const maybe = j as { error: unknown }
            if (maybe.error && typeof maybe.error === 'object' && 'code' in maybe.error && 'message' in maybe.error) {
              const g = maybe.error as GatewayError['error']
              throw new GatewayApiError(g, res.status, Number(res.headers.get('Retry-After') ?? 0) || null)
            }
          }
          if (j && typeof j === 'object' && j !== null && 'code' in j && 'message' in j) {
            const env = j as { code: string; message: string; status?: number; details?: unknown }
            throw new ApiError({ code: env.code, message: env.message, status: env.status ?? res.status, details: env.details, retryAfter: Number(res.headers.get('Retry-After') ?? 0) || null })
          }
        }
        const bodyText = await res.text().catch(() => res.statusText)
        throw new ApiError({ code: `http.${res.status}`, message: bodyText.slice(0, 800) || res.statusText, status: res.status, retryAfter: Number(res.headers.get('Retry-After') ?? 0) || null })
      }

      const ct = res.headers.get('content-type') ?? ''
      const wantsSSE = stream && ct.includes('text/event-stream')

      if (wantsSSE) {
        await consumeSSE(res, startTimeRef.current)
      } else {
        const text = await res.text()
        if (!text) {
          setOutput(t('playground.emptyResponse'))
          const elapsedEmpty = Math.round(performance.now() - startTimeRef.current)
          setTtfbMs(elapsedEmpty)
          setTotalMs(elapsedEmpty)
          setColdStart(null)
          clearColdCountdown()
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
        const elapsed = Math.round(performance.now() - startTimeRef.current)
        setTtfbMs(elapsed)
        setTotalMs(elapsed)
      }
      // success clears transient states
      setColdStart(null)
      clearColdCountdown()
      clearRetryCountdown()
      setRetryAfter(null)
      setRetryCountdown(null)
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setErr(t('playground.errors.aborted'))
        setErrCode('aborted')
        setErrStatus(null)
        clearColdCountdown()
        setColdStart(null)
        return
      }
      if (e instanceof GatewayApiError) {
        // textual before color — err string always carries code:message
        if (e.status === 429 || e.code.includes('TOKEN_RATE_LIMITED') || e.code.includes('RATE_LIMIT')) {
          const ra = e.retryAfter ?? null
          if (ra !== null && Number.isFinite(ra) && ra > 0) startRetryCountdown(ra)
          else {
            setRetryAfter(ra)
            setRetryCountdown(ra)
          }
          setErr(errText(e.code, e.message))
          setErrCode(e.code)
          setErrStatus(e.status)
          clearColdCountdown()
          setColdStart(null)
        } else if (e.status === 503 || e.code.includes('COLD_START') || e.code.toLowerCase().includes('cold_start')) {
          // if retry already attempted and still 503, surface without second retry
          clearColdCountdown()
          setColdStart(null)
          setErr(`${errText(e.code, e.message)} ${t('playground.retryAfter', { sec: e.retryAfter ?? 5 })}`)
          setErrCode(e.code)
          setErrStatus(e.status)
        } else {
          setErr(`${errText(e.code, e.message)}${e.retryAfter != null ? ` ${t('playground.retryAfter', { sec: e.retryAfter })}` : ''}`)
          setErrCode(e.code)
          setErrStatus(e.status)
          clearColdCountdown()
          setColdStart(null)
          // Mock 模式下 401 基本是 localStorage 里的历史密钥已随 mock 重启失效 —
          // 直接换上演示密钥，避免 dogfood 首跑卡死在 AUTH_MISSING。
          if (e.status === 401 && MOCK_DEMO_KEY && apiKey.trim() !== MOCK_DEMO_KEY) {
            restoreDemoKey()
            setErr(t('playground.errors.demoKeyRestored'))
          }
        }
        return
      }
      if (e instanceof ApiError) {
        setErr(`${errText(e.code, e.message)}${e.retryAfter != null ? ` ${t('playground.retryAfter', { sec: e.retryAfter })}` : ''}`)
        setErrCode(e.code)
        setErrStatus(e.status)
        if (e.status === 429 && e.retryAfter) startRetryCountdown(e.retryAfter)
        clearColdCountdown()
        setColdStart(null)
        // focus validation fields if applicable
        if (e.code.includes('MODEL_FIELD_MISSING')) window.setTimeout(() => deploymentRef.current?.focus(), 0)
        if (e.code.includes('AUTH_MISSING')) window.setTimeout(() => apiKeyRef.current?.focus(), 0)
        return
      }
      const msg = e instanceof Error ? e.message : 'Failed'
      setErr(msg)
      setErrCode(null)
      setErrStatus(null)
      clearColdCountdown()
      setColdStart(null)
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
