import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, gatewayFetch, readSSE, sseParseStream, GatewayApiError, ApiError } from '@/lib/api'
import { getStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Eye, EyeOff, ChevronUp, ChevronDown, Loader2, Timer, ArrowDown, ArrowRight } from 'lucide-react'
import { Input, Label, Textarea, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { AnnouncementPill } from '@/components/blueprint/AnnouncementPill'
import { PageHeader } from '@/components/PageHeader'
import { CopyableId } from '@/components/CopyableId'
import { JsonViewer } from '@/components/JsonViewer'
import { shortId } from '@/lib/unwrap'
import { getBillingRollup, buildDailySeries, fmtCny } from '@/lib/billing'
import { formatCount } from '@/lib/format'
import { TimeSeriesChart } from '@/components/charts/TimeSeriesChart'
import { useLocale } from '@/stores/locale'
import { ApiKeys } from '@/pages/ApiKeys'
import type { Deployment, GatewayError } from '@/types/api'
import { useTranslation } from 'react-i18next'

const STREAMABLE_STATES: Record<string, true> = {
  ready: true,
  idle: true,
  available: true,
  cold_starting: true,
}

const ROUTE_PATH: Record<string, string> = {
  chat: '/v1/chat/completions',
  completions: '/v1/completions',
  embeddings: '/v1/embeddings',
  messages: '/v1/messages',
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, n))
}

export function Playground() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId, orgs } = useOrg()
  const active = orgs.find((o) => o.id === activeOrgId) ?? null
  const initialDep = typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('deployment') ?? '') : ''
  const [deployment, setDeployment] = useState(initialDep)
  const [apiKey, setApiKey] = useState(() => (activeOrgId ? (getStoredApiKey(activeOrgId) ?? '') : ''))
  const [modelRoute, setModelRoute] = useState<'chat' | 'completions' | 'embeddings' | 'messages'>('chat')
  const [prompt, setPrompt] = useState('Hello, who are you?')
  const [stream, setStream] = useState(true)
  const [temperature, setTemperature] = useState(0.7)
  const [maxTokens, setMaxTokens] = useState(256)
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
  const [showKey, setShowKey] = useState(false)
  const [saved, setSaved] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(() => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem('playground_advanced_open') === 'true' : false
    } catch {
      return false
    }
  })
  const [showUndo, setShowUndo] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const VALID_TABS = ['experience', 'keys', 'cost', 'observe'] as const
  const rawTab = searchParams.get('tab')
  const activeTab = (VALID_TABS as readonly string[]).includes(rawTab ?? '') ? (rawTab as typeof VALID_TABS[number]) : 'experience'
  const setActiveTab = (tab: string) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    setSearchParams(next, { replace: true })
  }
  // streaming feedback — TTFB / total + cursor + auto-follow scroll
  const [ttfbMs, setTtfbMs] = useState<number | null>(null)
  const [totalMs, setTotalMs] = useState<number | null>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const [autoFollow, setAutoFollow] = useState(true)
  const outputRef = useRef<HTMLPreElement>(null)
  const eventsRef = useRef<HTMLPreElement>(null)
  const startTimeRef = useRef<number>(0)
  const autoFollowRef = useRef(true)
  const abortRef = useRef<AbortController | null>(null)
  const deploymentRef = useRef<HTMLInputElement>(null)
  const apiKeyRef = useRef<HTMLInputElement>(null)
  const coldIntervalRef = useRef<number | null>(null)
  const retryIntervalRef = useRef<number | null>(null)
  const savedTimeoutRef = useRef<number | null>(null)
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

  // keep apiKey in sync when org switches — prefill from localStorage per org
  useEffect(() => {
    if (!activeOrgId) return
    const stored = getStoredApiKey(activeOrgId)
    if (stored) setApiKey(stored)
  }, [activeOrgId])

  // persist advanced disclosure
  useEffect(() => {
    try {
      window.localStorage.setItem('playground_advanced_open', String(advancedOpen))
    } catch {
      // ignore quota
    }
  }, [advancedOpen])

  // cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (coldIntervalRef.current !== null) window.clearInterval(coldIntervalRef.current)
      if (retryIntervalRef.current !== null) window.clearInterval(retryIntervalRef.current)
      if (savedTimeoutRef.current !== null) window.clearTimeout(savedTimeoutRef.current)
      if (undoTimeoutRef.current !== null) window.clearTimeout(undoTimeoutRef.current)
    }
  }, [])

  // auto-follow: scroll output to bottom as tokens arrive unless user scrolled up
  const handleOutputScroll = useCallback(() => {
    const el = outputRef.current
    if (!el) return
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    const nearBottom = distance < 80
    setAutoFollow(nearBottom)
    autoFollowRef.current = nearBottom
  }, [])

  useEffect(() => {
    autoFollowRef.current = autoFollow
  }, [autoFollow])

  useEffect(() => {
    if (!autoFollowRef.current) return
    const el = outputRef.current
    if (!el) return
    // streaming updates fire rapidly — use instant scroll to avoid queuing smooth animations
    // respects prefers-reduced-motion by always using instant (no motion)
    el.scrollTop = el.scrollHeight
  }, [output, isStreaming])

  const deps = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: () => apiFetch<Deployment[]>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })
  const keysQ = useQuery({
    queryKey: ['api-keys', activeOrgId],
    queryFn: () => apiFetch('/api-keys', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && activeTab === 'keys',
  })
  const billingQ = useQuery({
    queryKey: ['billing-inference-usage', activeOrgId],
    queryFn: () => apiFetch<unknown>('/billing/inference/usage', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && (activeTab === 'cost' || activeTab === 'observe'),
  })
  const obsQ = useQuery({
    queryKey: ['observability-usage', activeOrgId],
    queryFn: () => apiFetch<unknown>('/observability/usage', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && activeTab === 'observe',
  })

  const allDeployments = (deps.data ?? []) as Deployment[]
  const streamableDeployments = allDeployments.filter((d) => STREAMABLE_STATES[d.state])
  const streamableNames = new Set(streamableDeployments.map((d) => d.name))
  // cost/observe 页签的汇总卡与折线图数据（原始 JSON 收进「原始数据」折叠项）
  const costRollup = getBillingRollup(billingQ.data)
  const costDaily = buildDailySeries(billingQ.data, null, null)
  const obsDaily = buildDailySeries(obsQ.data, null, null)
  const isDeploymentInvalid = deployment.trim().length > 0 && streamableDeployments.length > 0 && !streamableNames.has(deployment.trim())
  const isValidSk = /^sk-[A-Za-z0-9_-]{16,}$/.test(apiKey.trim())
  const storedKey = activeOrgId ? getStoredApiKey(activeOrgId) : null

  const isModelMissing = errCode?.includes('MODEL_FIELD_MISSING') || errCode === 'api-gateway.MODEL_FIELD_MISSING'
  const isAuthMissing = errCode?.includes('AUTH_MISSING') || errCode === 'api-gateway.AUTH_MISSING'
  const isOrgMissing = errCode === 'org.missing'

  const clampedTempForDisplay = clamp(Number(temperature), 0, 2)
  const clampedMaxForDisplay = clamp(Math.floor(Number(maxTokens) || 256), 1, 8192)
  const advancedSummary = t('playground.advancedSummary', {
    path: ROUTE_PATH[modelRoute],
    temp: clampedTempForDisplay,
    tokens: clampedMaxForDisplay,
    mode: stream ? t('playground.modeStreaming') : t('playground.modeNonStreaming'),
  })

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

  function handleSave() {
    if (activeOrgId && isValidSk) {
      setStoredApiKey(activeOrgId, apiKey.trim())
      setSaved(true)
      if (savedTimeoutRef.current !== null) window.clearTimeout(savedTimeoutRef.current)
      savedTimeoutRef.current = window.setTimeout(() => setSaved(false), 2000)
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
    setAutoFollow(true)
    autoFollowRef.current = true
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

  async function run() {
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
    setAutoFollow(true)
    autoFollowRef.current = true
    setLoading(true)
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    if (activeOrgId && isValidSk) setStoredApiKey(activeOrgId, apiKey.trim())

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
          setOutput(JSON.stringify(j, null, 2))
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
          setErr(`${e.code}: ${e.message}`)
          setErrCode(e.code)
          setErrStatus(e.status)
          clearColdCountdown()
          setColdStart(null)
        } else if (e.status === 503 || e.code.includes('COLD_START') || e.code.toLowerCase().includes('cold_start')) {
          // if retry already attempted and still 503, surface without second retry
          clearColdCountdown()
          setColdStart(null)
          setErr(`${e.code}: ${e.message} ${t('playground.retryAfter', { sec: e.retryAfter ?? 5 })}`)
          setErrCode(e.code)
          setErrStatus(e.status)
        } else {
          setErr(`${e.code}: ${e.message}${e.retryAfter != null ? ` ${t('playground.retryAfter', { sec: e.retryAfter })}` : ''}`)
          setErrCode(e.code)
          setErrStatus(e.status)
          clearColdCountdown()
          setColdStart(null)
        }
        return
      }
      if (e instanceof ApiError) {
        setErr(`${e.code}: ${e.message}${e.retryAfter != null ? ` ${t('playground.retryAfter', { sec: e.retryAfter })}` : ''}`)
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
    // sseParseStream is the underlying parser for readSSE per contract §4.3 — keep single reference with comment
    void sseParseStream

    let acc = ''
    let firstChunk = true
    setIsStreaming(true)
    for await (const data of readSSE(res)) {
      if (abortRef.current?.signal.aborted) break
      if (firstChunk) {
        firstChunk = false
        setTtfbMs(Math.round(performance.now() - t0))
      }
      setRawEvents((prev) => {
        const next = [...prev, data]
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
        } else if (!delta && data) {
          // fallback: if chunk is not OpenAI-shaped, still surface text
          // keep acc empty → first chunk sets output even without delta
          if (!acc) {
            acc = data
            setOutput(acc)
          }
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
  }

  const deploymentInvalidForA11y = isDeploymentInvalid
  const deploymentMissing = isModelMissing && !deployment.trim()
  const apiKeyMissing = isAuthMissing && !apiKey.trim()

  return (
    <div className="space-y-6">
      <PageHeader
        titleKey="playground.title"
        actions={
          <Badge variant="outline" className="font-mono text-xs" aria-label={t('playground.secureInference')}>
            {t('playground.secureInference')}
          </Badge>
        }
      />

      <div className="flex items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-1" role="tablist" aria-label={t('playground.tabs.aria', { defaultValue: 'playground tabs' })}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'experience'}
          onClick={() => setActiveTab('experience')}
          className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium ${activeTab === 'experience' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-text'}`}
        >
          {t('playground.tabs.experience', { defaultValue: '体验' })}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'keys'}
          onClick={() => setActiveTab('keys')}
          className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium ${activeTab === 'keys' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-text'}`}
        >
          {t('playground.tabs.keys', { defaultValue: '密钥' })}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'cost'}
          onClick={() => setActiveTab('cost')}
          className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium ${activeTab === 'cost' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-text'}`}
        >
          {t('playground.tabs.cost', { defaultValue: '调用与成本' })}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'observe'}
          onClick={() => setActiveTab('observe')}
          className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium ${activeTab === 'observe' ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-text'}`}
        >
          {t('playground.tabs.observe', { defaultValue: '观测' })}
        </button>
      </div>

      {activeTab === 'keys' && (
        <div className="space-y-4">
          {/* 密钥管理 = /api-keys 同一份组件（创建/列表/吊销），不再是原始 JSON dump */}
          <ApiKeys embedded />
          {keysQ.data != null ? (
            <details className="rounded-none border border-enterprise-border bg-enterprise-bg">
              <summary className="min-h-10 cursor-pointer list-none px-4 py-2 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                {t('playground.rawData', { defaultValue: '原始数据' })}
              </summary>
              <div className="border-t border-enterprise-border p-3">
                <JsonViewer data={keysQ.data} title={t('playground.tabs.keys', { defaultValue: '密钥' })} defaultCollapsed variant="reference" />
              </div>
            </details>
          ) : null}
        </div>
      )}
      {activeTab === 'cost' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>{t('playground.tabs.cost', { defaultValue: '调用与成本' })}</CardTitle>
                  <CardDescription>{t('playground.costDesc', { defaultValue: '本月调用量与费用汇总（人民币计价）' })}</CardDescription>
                </div>
                <Link
                  to="/billing"
                  className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 font-mono text-xs text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                >
                  {t('playground.openBilling', { defaultValue: '查看完整账单' })} <ArrowRight className="ml-1 h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {billingQ.isLoading ? (
                <div className="grid gap-px bg-enterprise-border sm:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-20 bg-enterprise-surface motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                  ))}
                </div>
              ) : billingQ.isError ? (
                <div role="alert" className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">
                  {billingQ.error instanceof Error ? billingQ.error.message : t('playground.loadFailed', { defaultValue: '加载失败' })}
                </div>
              ) : (
                <div className="grid gap-px bg-enterprise-border sm:grid-cols-3">
                  <div className="bg-enterprise-surface p-4">
                    <div className="font-mono text-xs text-enterprise-subtle">{t('playground.costTotal', { defaultValue: '本月费用' })}</div>
                    <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-enterprise-text">{costRollup?.cost != null ? fmtCny(costRollup.cost, locale) : '—'}</div>
                  </div>
                  <div className="bg-enterprise-surface p-4">
                    <div className="font-mono text-xs text-enterprise-subtle">{t('playground.costTokens', { defaultValue: 'Tokens' })}</div>
                    <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-enterprise-text">{costRollup?.tokens != null ? formatCount(costRollup.tokens, locale) : '—'}</div>
                  </div>
                  <div className="bg-enterprise-surface p-4">
                    <div className="font-mono text-xs text-enterprise-subtle">{t('playground.costRecords', { defaultValue: '调用次数' })}</div>
                    <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-enterprise-text">{costRollup?.records != null ? formatCount(costRollup.records, locale) : '—'}</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          {costDaily.length > 0 ? (
            <Card>
              <CardContent className="pt-4">
                <TimeSeriesChart
                  data={costDaily.map((d) => ({ date: d.date, value: d.cost }))}
                  metricLabel={t('playground.costDailyLabel', { defaultValue: '每日费用' })}
                  valueFormatter={(v) => fmtCny(v, locale)}
                  emptyText={t('playground.noUsageData', { defaultValue: '暂无用量数据' })}
                  ariaLabel={t('playground.costDailyLabel', { defaultValue: '每日费用' })}
                />
              </CardContent>
            </Card>
          ) : null}
          {billingQ.data != null ? (
            <details className="rounded-none border border-enterprise-border bg-enterprise-bg">
              <summary className="min-h-10 cursor-pointer list-none px-4 py-2 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                {t('playground.rawData', { defaultValue: '原始数据' })}
              </summary>
              <div className="border-t border-enterprise-border p-3">
                <JsonViewer data={billingQ.data} title={t('playground.tabs.cost', { defaultValue: '调用与成本' })} defaultCollapsed variant="reference" />
              </div>
            </details>
          ) : null}
        </div>
      )}
      {activeTab === 'observe' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>{t('playground.tabs.observe', { defaultValue: '观测' })}</CardTitle>
                  <CardDescription>{t('playground.observeDesc', { defaultValue: '部署与训练状态分布、用量时间序列' })}</CardDescription>
                </div>
                <Link
                  to="/observability"
                  className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 font-mono text-xs text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                >
                  {t('playground.openObservability', { defaultValue: '查看完整观测' })} <ArrowRight className="ml-1 h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {obsQ.isLoading ? (
                <div className="h-[220px] border border-enterprise-border bg-enterprise-surface motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              ) : obsQ.isError ? (
                <div role="alert" className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">
                  {obsQ.error instanceof Error ? obsQ.error.message : t('playground.loadFailed', { defaultValue: '加载失败' })}
                </div>
              ) : (
                <TimeSeriesChart
                  data={obsDaily.map((d) => ({ date: d.date, value: d.tokens }))}
                  metricLabel={t('playground.observeTokensLabel', { defaultValue: '每日 Tokens' })}
                  valueFormatter={(v) => formatCount(Math.round(v), locale)}
                  emptyText={t('playground.noUsageData', { defaultValue: '暂无用量数据' })}
                  ariaLabel={t('playground.observeTokensLabel', { defaultValue: '每日 Tokens' })}
                />
              )}
            </CardContent>
          </Card>
          {obsQ.data != null ? (
            <details className="rounded-none border border-enterprise-border bg-enterprise-bg">
              <summary className="min-h-10 cursor-pointer list-none px-4 py-2 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                {t('playground.rawData', { defaultValue: '原始数据' })}
              </summary>
              <div className="border-t border-enterprise-border p-3">
                <JsonViewer data={obsQ.data} title={t('playground.tabs.observe', { defaultValue: '观测' })} defaultCollapsed variant="reference" />
              </div>
            </details>
          ) : null}
        </div>
      )}
      {activeTab === 'experience' && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>{t('playground.controlsTitle')}</CardTitle>
          <CardDescription>{t('playground.controlsDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!apiKey.trim() && (
            <div className="border border-enterprise-border-strong bg-enterprise-raised rounded-control p-3 font-mono text-xs">
              {t('playground.noApiKey')}{' '}
              <Link to="/api-keys?return=/playground" className="underline decoration-[#6366F1] underline-offset-4">
                {t('playground.goCreate')} <ArrowRight className="h-3 w-3 inline" aria-hidden="true" />
              </Link>
              {t('playground.afterCreateAuto')}
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="deployment">{t('playground.deploymentLabel')}</Label>
              {streamableDeployments.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {streamableDeployments.slice(0, 4).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDeployment(d.name)}
                      className="inline-flex items-center gap-1.5 rounded-none border border-enterprise-border bg-enterprise-surface px-2 py-1 font-mono text-xs text-enterprise-muted hover:border-enterprise-border-strong hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-0 motion-transition-fast"
                      aria-label={t('playground.useDeployment', { name: d.name })}
                      title={`${d.name} · ${d.state}`}
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: d.state === 'ready' || d.state === 'idle' ? '#22c55e' : '#6366F1' }}
                        aria-hidden="true"
                      />
                      <span className="max-w-[14ch] truncate">{d.name}</span>
                    </button>
                  ))}
                  {allDeployments.length - streamableDeployments.length > 0 && (
                    <span className="font-mono text-xs text-enterprise-subtle">
                      {t('playground.nonStreamable', { count: allDeployments.length - streamableDeployments.length })}
                    </span>
                  )}
                </div>
              )}
              <div className="flex gap-2 items-start">
                <div className="flex-1 space-y-1.5">
                  <Input
                    ref={deploymentRef}
                    id="deployment"
                    list="deployment-list"
                    value={deployment}
                    onChange={(e) => setDeployment(e.target.value)}
                    placeholder={t('playground.deploymentPlaceholder')}
                    className={`font-mono text-sm transition-colors ${deploymentMissing ? 'border-[#ef4444]/20 ring-2 ring-[#ef4444]/20' : deploymentInvalidForA11y ? 'border-[#6366F1]/30 ring-1 ring-[#6366F1]/20' : ''}`}
                    aria-label={t('playground.aria.deploymentName')}
                    aria-describedby="deployment-help"
                    aria-invalid={deploymentMissing || deploymentInvalidForA11y ? true : undefined}
                    disabled={!activeOrgId}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <datalist id="deployment-list">
                    {streamableDeployments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name} ({d.state})
                      </option>
                    ))}
                  </datalist>
                  <p className="font-mono text-xs leading-4 text-enterprise-subtle">
                    {t('playground.modelInGateway')}{' '}
                    <a href="/deployments" className="underline hover:text-enterprise-text">
                      /deployments
                    </a>
                  </p>
                  {deployment.trim() && (
                    <div className="rounded-none border border-transparent bg-enterprise-raised px-3 py-2 font-mono text-xs">
                      <span className="text-enterprise-subtle">{t('playground.modelField', { defaultValue: 'model:' })}</span> &quot;{deployment.trim()}&quot; <span className="text-enterprise-subtle">{t('playground.deploymentNameHint', { defaultValue: '← deployment.name' })}</span>
                    </div>
                  )}
                  {deploymentInvalidForA11y ? (
                    <p className="font-mono text-xs leading-4 text-enterprise-danger" role="alert">
                      {t('playground.notStreamable')}
                      <span className="mx-1" aria-hidden="true">
                        ·
                      </span>
                      <a href="/deployments" className="underline hover:text-enterprise-danger">{t('playground.viewDeployments')}</a>
                    </p>
                  ) : deploymentMissing ? (
                    <p id="deployment-help" className="text-xs leading-4 text-enterprise-danger">
                      {t('playground.deploymentNameRequired')}
                    </p>
                  ) : (
                    <p id="deployment-help" className="text-xs leading-4 text-enterprise-muted">
                      {t('playground.deploymentHelp')}
                      <span className="mx-1" aria-hidden="true">
                        ·
                      </span>
                      <a href="/deployments" className="underline hover:text-enterprise-text">{t('playground.viewDeployments')}</a>
                      {streamableDeployments.length > 0 && (
                        <span className="ml-1 font-mono">
                          <span aria-hidden="true">· </span>
                          {t('playground.readyCount', { count: streamableDeployments.length })}
                        </span>
                      )}
                    </p>
                  )}
                  {isOrgMissing && (
                    <p className="text-xs leading-4 text-enterprise-danger" role="alert">{t('playground.noOrg')}</p>
                  )}
                </div>
                <Badge
                  variant="outline"
                  className="font-mono text-xs shrink-0 mt-1.5"
                  aria-label={t('playground.activeDeploymentsAria', { active: streamableDeployments.length, total: allDeployments.length })}
                  title={t('playground.streamableTitle', { active: streamableDeployments.length, total: allDeployments.length })}
                >
                  {t('playground.activeDeployments', { active: streamableDeployments.length, total: allDeployments.length })}
                </Badge>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 font-mono text-xs text-enterprise-subtle" aria-label={t('playground.aria.activeOrgContext')}>
                <span>{t('playground.org')} {activeOrgId ? shortId(activeOrgId) : '—'} ✓</span>
                {activeOrgId && <CopyableId id={activeOrgId} len={8} />}
              </div>
              <Label htmlFor="pg-apikey">{t('playground.apiKeyLabel')}</Label>
              <div className="flex gap-2 items-start">
                <div className="relative flex-1">
                  <Input
                    ref={apiKeyRef}
                    id="pg-apikey"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    onBlur={() => setApiKey((v) => v.trim())}
                    placeholder={t('playground.apiKeyPlaceholder')}
                    type={showKey ? 'text' : 'password'}
                    aria-describedby="apikey-hint"
                    aria-invalid={!isValidSk && apiKey.length > 0 ? true : apiKeyMissing ? true : undefined}
                    className={`font-mono text-sm pr-10 transition-colors ${!isValidSk && apiKey.length > 0 ? 'border-enterprise-danger ring-1 ring-[#ef4444]/20' : apiKeyMissing ? 'border-[#ef4444]/20 ring-2 ring-[#ef4444]/20' : ''}`}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <IconButton
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? t('playground.hideApiKey') : t('playground.showApiKey')}
                    className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 text-enterprise-muted hover:text-enterprise-text"
                    title={showKey ? t('playground.hideApiKey') : t('playground.showApiKey')}
                  >
                    {showKey ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </IconButton>
                </div>
                <Button
                  size="sm"
                  variant={isValidSk ? 'default' : 'outline'}
                  onClick={handleSave}
                  type="button"
                  disabled={!isValidSk}
                  className="mt-0.5 shrink-0"
                >{t('playground.save')}</Button>
                {saved && (
                  <Badge variant="success" className="font-mono text-xs mt-1 shrink-0" aria-label={t('playground.savedForOrg')}>{t('playground.saved')}</Badge>
                )}
              </div>
              <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
                {saved ? t('playground.savedForOrg') : ''}
              </div>
              <p id="apikey-hint" className="text-xs leading-4 text-enterprise-muted">
                <a href="/api-keys" className="underline hover:text-enterprise-text">{t('playground.createApiKeyHint')}</a>{' '}
                {t('playground.secureHint')}
                {storedKey && activeOrgId && (
                  <span className="ml-2 font-mono text-xs text-enterprise-indigo">{t('playground.savedFor', { id: activeOrgId.slice(0, 8) })}</span>
                )}
                {!isValidSk && apiKey.length > 0 ? <span className="ml-2 text-enterprise-danger">{t('playground.apiKeyNeedPrefix')}</span> : null}
              </p>
            </div>
          </div>

          <details
            open={advancedOpen}
            onToggle={(e) => setAdvancedOpen((e.currentTarget as HTMLDetailsElement).open)}
            className="rounded-none border border-transparent bg-enterprise-raised p-3 transition-colors"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-enterprise-text">
              <span>{t('playground.advancedTitle')}</span>
              {!advancedOpen && (
                <span className="ml-auto truncate font-mono text-xs font-normal text-enterprise-muted" title={advancedSummary}>
                  {advancedSummary}
                </span>
              )}
              <span className="text-enterprise-muted ml-1 shrink-0" aria-hidden="true">
                {advancedOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>
            </summary>
            <div className="mt-4 grid gap-4 md:grid-cols-4">
              <div className="space-y-1.5">
                <span id="pg-route-label" className="block font-mono text-xs font-medium tracking-tight text-enterprise-muted">{t('playground.routeLabel')}</span>
                <div role="radiogroup" aria-labelledby="pg-route-label" aria-describedby="pg-route-help" className="flex flex-wrap gap-1.5">
                  {(['chat', 'completions', 'embeddings', 'messages'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      role="radio"
                      aria-checked={modelRoute === r}
                      onClick={() => setModelRoute(r)}
                      className={`inline-flex min-h-7 items-center rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg ${modelRoute === r ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text'}`}
                      title={ROUTE_PATH[r]}
                    >
                      {ROUTE_PATH[r]}
                    </button>
                  ))}
                </div>
                <p id="pg-route-help" className="text-xs leading-4 text-enterprise-muted">
                  {t('playground.routeHelp')}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pg-temperature">{t('playground.temperatureLabel')}</Label>
                <Input
                  id="pg-temperature"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  max={2}
                  value={temperature}
                  onChange={(e) => {
                    const v = e.target.value === '' ? 0 : Number(e.target.value)
                    setTemperature(Number.isFinite(v) ? v : 0)
                  }}
                  className="font-mono text-sm"
                />
                <p className="text-xs leading-4 text-enterprise-muted">{t('playground.temperatureHelp')}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pg-maxtokens">{t('playground.maxTokensLabel')}</Label>
                <Input
                  id="pg-maxtokens"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={8192}
                  value={maxTokens}
                  onChange={(e) => {
                    const v = e.target.value === '' ? 1 : Number(e.target.value)
                    setMaxTokens(Number.isFinite(v) ? Math.floor(v) : 1)
                  }}
                  className="font-mono text-sm"
                />
                <p className="text-xs leading-4 text-enterprise-muted">{t('playground.maxTokensHelp')}</p>
              </div>
              <div className="space-y-1.5 flex flex-col justify-end pb-1">
                <Label htmlFor="pg-stream" className="sr-only">{t('playground.streamToggleAria')}</Label>
                <label htmlFor="pg-stream" className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    id="pg-stream"
                    type="checkbox"
                    checked={stream}
                    onChange={(e) => setStream(e.target.checked)}
                    className="h-4 w-4 rounded-none border-enterprise-border text-enterprise-indigo transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-0"
                  />
                  {t('playground.streamResponse')}
                </label>
                <p className="text-xs leading-4 text-enterprise-muted">{stream ? t('playground.sseStreaming') : t('playground.singleJson')}</p>
              </div>
            </div>
          </details>

          <div className="space-y-1.5 rounded-none border border-transparent bg-enterprise-raised p-3">
            <Label htmlFor="pg-prompt">{t('playground.promptLabel')}</Label>
            <Textarea
              id="pg-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder={t('playground.promptPlaceholder')}
              className="border-transparent bg-enterprise-raised focus-visible:border-enterprise-indigo"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => void run()}
              disabled={loading || isStreaming || !deployment.trim() || !apiKey.trim()}
              aria-busy={loading || isStreaming || undefined}
              variant="default"
              type="button"
              className={`transition-colors ${loading || isStreaming ? 'motion-safe:animate-pulse' : ''}`}
            >
              {loading || isStreaming ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  {t('playground.running')}
                </>
              ) : stream ? (
                t('playground.runStream')
              ) : (
                t('playground.run')
              )}
            </Button>
            <Button
              variant="outline"
              onClick={() => abortRef.current?.abort()}
              disabled={!loading && !isStreaming}
              type="button"
              className={`transition-colors ${loading || isStreaming ? 'motion-safe:animate-pulse border-[#6366F1]/30' : ''}`}
              aria-busy={loading || isStreaming || undefined}
            >{t('playground.stop')}</Button>
            <Button variant="ghost" onClick={handleClear} type="button" className="transition-colors">{t('playground.clear')}</Button>
            {showUndo && (
              <span className="inline-flex items-center gap-2 text-xs text-enterprise-muted">
                {t('playground.cleared')}
                <Button size="sm" variant="outline" onClick={handleUndo} type="button" className="h-7 text-xs">{t('playground.undo')}</Button>
              </span>
            )}
          </div>

          {coldStart && (
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="flex flex-wrap items-center gap-2 rounded-none border border-[#6366F1]/20 bg-[#6366F1]/10 px-3 py-2"
            >
              <AnnouncementPill variant="warning" size="sm" aria-label={t('playground.coldStartWarming')}>
                {t('playground.coldStartWarming')}
                {' — '}
                {coldStartRemaining !== null && coldStartRemaining > 0
                  ? t('playground.retryAfter', { sec: coldStartRemaining })
                  : coldStartRemaining === 0
                    ? t('playground.retryNow')
                    : t('playground.errors.coldStart')}
              </AnnouncementPill>
              <span className="text-xs leading-4 text-enterprise-indigo">{t('playground.scalingFromZero')}</span>
              <span className="font-mono text-xs text-enterprise-muted">{t('playground.modelIsDeployment')}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => abortRef.current?.abort()}
                type="button"
                className="ml-auto h-7 text-xs focus-visible:ring-enterprise-indigo"
              >{t('playground.abort')}</Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void run()}
                type="button"
                className="h-7 text-xs focus-visible:ring-enterprise-indigo"
              >
                {coldStartRemaining !== null && coldStartRemaining > 0 ? t('playground.retryAfter', { sec: coldStartRemaining }) : t('playground.retryNow')}
              </Button>
            </div>
          )}

          {err && (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 text-sm leading-5 text-enterprise-danger whitespace-pre-wrap break-all"
            >
              {errCode && <span className="font-mono text-xs font-semibold">{errCode}: </span>}
              {err}
              {(errStatus === 429 ||
                errCode?.includes('TOKEN_RATE_LIMITED') ||
                errCode?.includes('RATE_LIMIT') ||
                err?.includes('TOKEN_RATE_LIMITED') ||
                err?.includes('RATE_LIMIT')) && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <AnnouncementPill variant="danger" size="sm" aria-label={t('playground.aria.rateLimitedRetryAfter')}>
                    429 {t('playground.retryAfter', { sec: retryAfter ?? '?' })} — TOKEN_RATE_LIMITED
                  </AnnouncementPill>
                  <Button size="sm" variant="outline" onClick={() => void run()} type="button" className="bg-enterprise-surface focus-visible:ring-enterprise-indigo">
                    {retryCountdown !== null && retryCountdown > 0
                      ? t('playground.retryAfter', { sec: retryCountdown })
                      : retryAfter !== null
                        ? t('playground.retryAfter', { sec: retryAfter })
                        : t('playground.retry')}
                  </Button>
                  <a href="/billing" className="text-xs underline hover:text-enterprise-danger">{t('playground.viewUsageBilling')}</a>
                  {retryCountdown !== null && retryCountdown > 0 && (
                    <span className="text-xs text-enterprise-danger">{t('playground.retryingIn', { sec: retryCountdown })}</span>
                  )}
                </div>
              )}
              {(errCode?.includes('COLD_START') ||
                errCode?.toLowerCase().includes('cold_start') ||
                errStatus === 503 ||
                err?.toLowerCase().includes('cold_start')) && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <AnnouncementPill variant="warning" size="sm" aria-label={t('playground.aria.coldStart')}>
                    {t('playground.coldStartRetry', { sec: retryAfter !== null ? retryAfter : 5 })}
                  </AnnouncementPill>
                  <a href={`/deployments/${encodeURIComponent(deployment.trim())}`} className="inline-flex">
                    <Button size="sm" variant="outline" type="button" className="bg-enterprise-surface focus-visible:ring-enterprise-indigo">
                      {t('playground.viewDeployment', { name: deployment.trim() || '…' })}
                    </Button>
                  </a>
                  <Button size="sm" variant="outline" onClick={() => void run()} type="button" className="focus-visible:ring-enterprise-indigo">{t('playground.retry')}</Button>
                  <span className="text-xs text-enterprise-danger">{t('playground.scalingFromZero')}</span>
                </div>
              )}
              {(errCode?.includes('TOKEN_RATE_LIMITED') || err?.includes('TOKEN_RATE_LIMITED')) && (
                <span className="ml-2 inline-flex">
                  <Badge variant="danger" className="font-mono text-xs" aria-label={t('playground.aria.rateLimited')}>
                    {t('playground.rateLimitedShort')}
                  </Badge>
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <TerminalCard
              title={t('playground.terminalTitle', { model: deployment.trim() || 'no model' })}
          subtitle={t('playground.terminalSubtitle', { path: ROUTE_PATH[modelRoute] })}
          headerAction={
            <div className="flex items-center gap-2">
              {isStreaming ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-enterprise-indigo" aria-live="polite" aria-atomic="true">
                  <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin motion-reduce:animate-none" aria-hidden="true" />{t('playground.streaming')}</span>
              ) : null}
              {ttfbMs !== null && totalMs !== null ? (
                <Badge variant="outline" className="font-mono text-xs" aria-label={t('playground.ttfbTotal', { ttfb: ttfbMs, total: totalMs })}>
                  {t('playground.ttfbTotal', { ttfb: ttfbMs, total: totalMs })}
                </Badge>
              ) : ttfbMs !== null ? (
                <Badge variant="outline" className="font-mono text-xs">
                  {t('playground.ttfb', { ms: ttfbMs })}
                </Badge>
              ) : null}
            </div>
          }
          loading={loading}
        >
          {/* Token stream renders in terminal cell — gatewayFetch/readSSE */}
          <div className="space-y-3">
            {/* cold start and rate limited pills inside terminal */}
            {coldStart && (
              <div className="flex flex-wrap items-center gap-2" role="status" aria-live="polite">
                <AnnouncementPill variant="warning" size="sm">{t('playground.coldStartWarming')} {t('playground.retryAfter', { sec: coldStartRemaining ?? 5 })}</AnnouncementPill>
                <Button size="sm" variant="outline" onClick={() => void run()} type="button" className="h-7 text-xs focus-visible:ring-enterprise-indigo">{t('playground.retry')}</Button>
                <Button size="sm" variant="ghost" onClick={() => abortRef.current?.abort()} type="button" className="h-7 text-xs focus-visible:ring-enterprise-indigo">{t('playground.abort')}</Button>
              </div>
            )}
            {(errStatus === 429 || errCode?.includes('TOKEN_RATE_LIMITED') || errCode?.includes('RATE_LIMIT')) && (
              <div className="flex flex-wrap items-center gap-2" role="status" aria-live="polite">
                <AnnouncementPill variant="danger" size="sm">429 {t('playground.retryAfter', { sec: retryAfter ?? '?' })} — TOKEN_RATE_LIMITED</AnnouncementPill>
                <Button size="sm" variant="outline" onClick={() => void run()} type="button" className="h-7 text-xs focus-visible:ring-enterprise-indigo">
                  {retryCountdown !== null && retryCountdown > 0 ? t('playground.retryAfter', { sec: retryCountdown }) : t('playground.retry')}
                </Button>
              </div>
            )}
            <div className="relative">
              <pre
                ref={outputRef}
                onScroll={handleOutputScroll}
                tabIndex={0}
                aria-label={t('playground.aria.modelOutput')}
                aria-live="polite"
                className="max-h-[420px] min-h-[120px] overflow-auto whitespace-pre-wrap break-words rounded-none border border-enterprise-border bg-enterprise-terminal p-4 font-mono text-sm leading-6 text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
              >
                {output}
                {isStreaming && <span className="animate-pulse motion-reduce:animate-none" aria-hidden="true">▌</span>}
                {!output && !isStreaming ? t('playground.noOutput') : null}
              </pre>
              {!autoFollow && output.length > 300 && (
                <div className="absolute bottom-3 right-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setAutoFollow(true)
                      autoFollowRef.current = true
                      const el = outputRef.current
                      if (el) el.scrollTop = el.scrollHeight
                    }}
                    type="button"
                    className="shadow-none motion-reduce:transition-none focus-visible:ring-enterprise-indigo"
                    aria-label={t('playground.aria.jumpToBottom')}
                  >
                    <ArrowDown className="h-3 w-3 mr-1" aria-hidden="true" />{t('playground.jumpToBottom')}</Button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-enterprise-muted" aria-live="polite" aria-atomic="true">
              {ttfbMs !== null && (
                <span className="inline-flex items-center gap-1" aria-label={t('playground.aria.timeToFirstByte', { ms: ttfbMs })}>
                  <Timer className="h-3 w-3" aria-hidden="true" />
                  {t('playground.ttfb', { ms: ttfbMs })}
                </span>
              )}
              {totalMs !== null && <span>{t('playground.totalMs', { ms: totalMs })}</span>}
              {output && <span>{t('playground.chars', { count: output.length })}</span>}
              {!autoFollow && output.length > 300 && <span className="text-enterprise-muted">{t('playground.paused')}</span>}
              {isStreaming && ttfbMs === null && <span className="inline-flex items-center gap-1 text-enterprise-indigo">{t('playground.waitingForFirstByte')}</span>}
            </div>
            <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {isStreaming ? t('playground.streamingChars', { count: output.length, ttfb: ttfbMs ?? 'pending' }) : output ? t('playground.outputChars', { count: output.length, total: totalMs ?? '?' }) : ''}
            </div>
          </div>
        </TerminalCard>

        <Card>
          <CardHeader>
            <CardTitle>{t('playground.eventsTitle')}</CardTitle>
            <CardDescription aria-live="polite">{t('playground.eventsTitle')} ({rawEvents.length})</CardDescription>
          </CardHeader>
          <CardContent>
            <details open={rawEvents.length > 0} className="group">
              <summary className="cursor-pointer list-none text-xs font-medium text-enterprise-muted group-open:mb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo rounded-none">
                <span className="inline-flex items-center gap-1">{t('playground.showEvents')}</span>
                <span className="ml-2 font-mono text-xs">({rawEvents.length})</span>
              </summary>
              <pre
                ref={eventsRef}
                className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-none border border-enterprise-border bg-enterprise-terminal p-4 font-mono text-xs leading-5 text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                tabIndex={0}
                aria-label={t('playground.rawSseAria')}
              >
                {rawEvents.length ? rawEvents.join('\n') : t('playground.noEvents')}
              </pre>
            </details>
            {!rawEvents.length && <p className="mt-2 text-xs text-enterprise-muted">{t('playground.streamingAppear')}</p>}
          </CardContent>
        </Card>
      </div>
        </>
      )}
    </div>
  )
}
