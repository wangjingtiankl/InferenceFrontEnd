import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { gatewayFetch, readSSE, GatewayApiError, ApiError } from '@/lib/api'
import { requestWithPolicy } from '@/lib/request-policy'
import { useOrg } from '@/stores/org'
import { classifyCode, explainError } from '@/lib/error-taxonomy'
import { formatJsonPretty } from '@/lib/format'
import type { ErrorKind } from '@/lib/error-taxonomy'
import { MOCK_DEMO_KEY, clamp } from './shared'
import type { ModelRoute } from './shared'

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export type InferenceRunParams = {
  deployment: string
  apiKey: string
  modelRoute: ModelRoute
  prompt: string
  stream: boolean
  temperature: number
  maxTokens: number
  systemPrompt?: string
  messages?: ChatMessage[]
  onComplete?: (output: string) => void
}

export type InferenceRunnerOptions = {
  deploymentRef: RefObject<HTMLSelectElement | null>
  apiKeyRef: RefObject<HTMLInputElement | null>
  restoreDemoKey: () => void
  resetFollow: () => void
}

export function useInferenceRunner(opts: InferenceRunnerOptions) {
  const { t } = useTranslation()
  const activeOrgId = useOrg((s) => s.activeOrgId)
  const { deploymentRef, apiKeyRef, restoreDemoKey, resetFollow } = opts

  const [output, setOutput] = useState('')
  const [rawEvents, setRawEvents] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [errCode, setErrCode] = useState<string | null>(null)
  const [errStatus, setErrStatus] = useState<number | null>(null)
  const [errKind, setErrKind] = useState<ErrorKind | null>(null)
  const [coldStart, setColdStart] = useState<string | null>(null)
  const [coldStartRemaining, setColdStartRemaining] = useState<number | null>(null)
  const [retryAfter, setRetryAfter] = useState<number | null>(null)
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [showUndo, setShowUndo] = useState(false)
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

  async function run({
    deployment,
    apiKey,
    modelRoute,
    prompt,
    stream,
    temperature,
    maxTokens,
    systemPrompt,
    messages,
    onComplete,
  }: InferenceRunParams): Promise<void> {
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
    const trimmedSys = systemPrompt?.trim()
    const chatMessages: ChatMessage[] =
      messages && messages.length > 0
        ? [
            ...(trimmedSys ? [{ role: 'system' as const, content: trimmedSys }] : []),
            ...messages,
          ]
        : [
            ...(trimmedSys ? [{ role: 'system' as const, content: trimmedSys }] : []),
            { role: 'user' as const, content: prompt },
          ]

    const body =
      modelRoute === 'chat'
        ? { model: deployment.trim(), messages: chatMessages, stream, temperature: clampedTemp, max_tokens: clampedMax }
        : modelRoute === 'completions'
          ? { model: deployment.trim(), prompt, stream, temperature: clampedTemp, max_tokens: clampedMax }
          : modelRoute === 'embeddings'
            ? { model: deployment.trim(), input: prompt }
            : {
                model: deployment.trim(),
                ...(trimmedSys ? { system: trimmedSys } : {}),
                messages: chatMessages.filter((m) => m.role !== 'system'),
                stream,
                max_tokens: clampedMax,
              }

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

      let finalOutput = ''
      if (wantsSSE) {
        finalOutput = await consumeSSE(res, startTimeRef.current)
      } else {
        const text = await res.text()
        if (!text) {
          finalOutput = t('playground.emptyResponse')
          setOutput(finalOutput)
          // oxlint-disable-next-line react/purity -- request-timeline read, never during render
          const elapsedEmpty = Math.round(performance.now() - startTimeRef.current)
          setTtfbMs(elapsedEmpty)
          setTotalMs(elapsedEmpty)
          onComplete?.(finalOutput)
          return
        }
        try {
          const j = JSON.parse(text) as unknown
          finalOutput = formatJsonPretty(j)
          setOutput(finalOutput)
          setRawEvents([text])
        } catch {
          finalOutput = text
          setOutput(text)
          setRawEvents([text])
        }
        // oxlint-disable-next-line react/purity -- request-timeline read, never during render
        const elapsed = Math.round(performance.now() - startTimeRef.current)
        setTtfbMs(elapsed)
        setTotalMs(elapsed)
      }
      resetTransientStates()
      onComplete?.(finalOutput)
      return
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setErr(t('playground.errors.aborted'))
        setErrCode('aborted')
        setErrStatus(null)
        setErrKind('unknown')
        return
      }
      if (e instanceof GatewayApiError || e instanceof ApiError) {
        const x = explainError(e)
        setErrCode(e.code)
        setErrStatus(e.status)
        setErrKind(x.kind)
        if (x.kind === 'cold-start') {
          setErr(`${x.message} ${t('playground.retryAfter', { sec: x.retryAfter ?? 5 })}`)
        } else if (x.kind === 'rate-limit' || x.kind === 'quota') {
          setErr(x.message)
        } else {
          setErr(`${x.message}${x.retryAfter != null ? ` ${t('playground.retryAfter', { sec: x.retryAfter })}` : ''}`)
        }
        if (x.action === 'focus-model-field') window.setTimeout(() => deploymentRef.current?.focus(), 0)
        if (x.action === 'focus-api-key') window.setTimeout(() => apiKeyRef.current?.focus(), 0)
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
      return
    } finally {
      setLoading(false)
      setIsStreaming(false)
    }
  }

  async function consumeSSE(res: Response, t0: number): Promise<string> {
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
      } catch {
        acc += data
        setOutput(acc)
      }
    }
    const elapsed = Math.round(performance.now() - t0)
    setTotalMs(elapsed)
    if (firstChunk) setTtfbMs(elapsed)
    setIsStreaming(false)
    return acc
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
