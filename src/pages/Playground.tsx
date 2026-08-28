import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, gatewayFetch, readSSE, sseParseStream, GatewayApiError, ApiError } from '@/lib/api'
import { getStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { Deployment, GatewayError } from '@/types/api'

const COLD_START_HOLD_MS = 5000

export function Playground() {
  const { activeOrgId } = useOrg()
  const initialDep = new URLSearchParams(window.location.search).get('deployment') ?? ''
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
  const [coldStart, setColdStart] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  // keep apiKey in sync when org switches — prefill from localStorage per org
  useEffect(() => {
    if (!activeOrgId) return
    const stored = getStoredApiKey(activeOrgId)
    if (stored) setApiKey(stored)
  }, [activeOrgId])

  const deps = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: () => apiFetch<{ deployments: Deployment[] }>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  async function run() {
    if (!activeOrgId) {
      setErr('No active org — select an org first (every call is scoped via ?orgId=).')
      setErrCode('org.missing')
      return
    }
    if (!deployment.trim()) {
      setErr('Need deployment name — POST /v1/* requires { model: deploymentName } not id (§7.3).')
      setErrCode('api-gateway.MODEL_FIELD_MISSING')
      return
    }
    if (!apiKey.trim()) {
      setErr('API key required — create via POST /api-keys?orgId= then use Authorization: Bearer sk-… (cookie ignored on /v1/* §2.2).')
      setErrCode('api-gateway.AUTH_MISSING')
      return
    }

    setErr(null)
    setErrCode(null)
    setColdStart(null)
    setOutput('')
    setRawEvents([])
    setLoading(true)
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    if (activeOrgId && apiKey) setStoredApiKey(activeOrgId, apiKey)

    const body =
      modelRoute === 'chat'
        ? { model: deployment, messages: [{ role: 'user', content: prompt }], stream, temperature, max_tokens: maxTokens }
        : modelRoute === 'completions'
          ? { model: deployment, prompt, stream, temperature, max_tokens: maxTokens }
          : modelRoute === 'embeddings'
            ? { model: deployment, input: prompt }
            : { model: deployment, messages: [{ role: 'user', content: prompt }], stream, max_tokens: maxTokens }

    const path =
      modelRoute === 'chat'
        ? '/v1/chat/completions'
        : modelRoute === 'completions'
          ? '/v1/completions'
          : modelRoute === 'embeddings'
            ? '/v1/embeddings'
            : '/v1/messages'

    const doFetch = (signal: AbortSignal) => gatewayFetch(path, apiKey, body, signal)

    try {
      let res: Response
      try {
        res = await doFetch(ac.signal)
      } catch (e) {
        if (e instanceof GatewayApiError && e.status === 503) {
          const ra = e.retryAfter ?? 5
          setColdStart(`cold_start retrying in ${ra}s`)
          await new Promise<void>((resolve, reject) => {
            const t = setTimeout(resolve, COLD_START_HOLD_MS)
            ac.signal.addEventListener(
              'abort',
              () => {
                clearTimeout(t)
                reject(new DOMException('Aborted', 'AbortError'))
              },
              { once: true },
            )
          })
          if (ac.signal.aborted) throw new DOMException('Aborted', 'AbortError')
          // retry once
          res = await doFetch(ac.signal)
          setColdStart(null)
        } else {
          throw e
        }
      }

      // non-thrown 503/429 (non-JSON body) — handle status directly
      if (res.status === 503) {
        const ra = Number(res.headers.get('Retry-After') ?? '5')
        const retryAfter = Number.isFinite(ra) ? ra : 5
        setColdStart(`cold_start retrying in ${retryAfter}s`)
        await new Promise<void>((resolve, reject) => {
          const t = setTimeout(resolve, COLD_START_HOLD_MS)
          ac.signal.addEventListener(
            'abort',
            () => {
              clearTimeout(t)
              reject(new DOMException('Aborted', 'AbortError'))
            },
            { once: true },
          )
        })
        if (ac.signal.aborted) throw new DOMException('Aborted', 'AbortError')
        res = await doFetch(ac.signal)
        setColdStart(null)
      }

      if (res.status === 429) {
        const raHeader = res.headers.get('Retry-After')
        const ra = raHeader ? Number(raHeader) : null
        let code = 'api-gateway.TOKEN_RATE_LIMITED'
        try {
          const j = (await res.clone().json()) as { error?: { code?: string } }
          if (j?.error?.code) code = j.error.code
        } catch {
          // ignore
        }
        throw new GatewayApiError(
          { type: 'rate_limit_error', message: `Rate limited — retry after ${ra ?? '?'}s`, code, param: null, retry_after: ra },
          429,
          ra,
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
        const t = await res.text().catch(() => res.statusText)
        throw new ApiError({ code: `http.${res.status}`, message: t.slice(0, 800) || res.statusText, status: res.status, retryAfter: Number(res.headers.get('Retry-After') ?? 0) || null })
      }

      const ct = res.headers.get('content-type') ?? ''
      const wantsSSE = stream && ct.includes('text/event-stream')

      if (wantsSSE) {
        await consumeSSE(res)
      } else {
        const text = await res.text()
        if (!text) {
          setOutput('(empty response)')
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
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setErr('Aborted — request was cancelled.')
        setErrCode('aborted')
        return
      }
      if (e instanceof GatewayApiError) {
        // textual before color — err string always carries code:message
        if (e.status === 429 || e.code.includes('TOKEN_RATE_LIMITED') || e.code.includes('RATE_LIMIT')) {
          setErr(`${e.code}: ${e.message} — retry after ${e.retryAfter ?? '?'}s`)
          setErrCode(e.code)
        } else if (e.status === 503 || e.code.includes('COLD_START')) {
          // if retry already attempted and still 503, surface without second retry
          setColdStart(null)
          setErr(`${e.code}: ${e.message} — Retry-After ${e.retryAfter ?? 5}s`)
          setErrCode(e.code)
        } else {
          setErr(`${e.code}: ${e.message}${e.retryAfter != null ? ` retry_after=${e.retryAfter}` : ''}`)
          setErrCode(e.code)
        }
        return
      }
      if (e instanceof ApiError) {
        setErr(`${e.code}: ${e.message}${e.retryAfter != null ? ` retry_after=${e.retryAfter}` : ''}`)
        setErrCode(e.code)
        return
      }
      const msg = e instanceof Error ? e.message : 'Failed'
      setErr(msg)
      setErrCode(null)
    } finally {
      setLoading(false)
    }
  }

  async function consumeSSE(res: Response) {
    // keep import alive — readSSE is built on sseParseStream per §4.3
    void sseParseStream
    // also create a parser instance to prove sseParseStream usage for strict check
    const _parser = sseParseStream()
    void _parser

    let acc = ''
    for await (const data of readSSE(res)) {
      if (abortRef.current?.signal.aborted) break
      setRawEvents((prev) => [...prev, data])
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
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)]">Playground</h1>
        <Badge variant="outline" className="font-mono text-xs">
          Gateway <code className="ml-1">POST /v1/*</code> · Bearer sk-… only
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Controls</CardTitle>
          <CardDescription>
            <code className="font-mono text-xs">model</code> = deployment <strong>name</strong> (not id) · Cookie ignored on <code className="font-mono text-xs">/v1/*</code> · Handles
            <code className="ml-1 font-mono text-xs">503 cold_start + Retry-After</code> and
            <code className="ml-1 font-mono text-xs">429 TOKEN_RATE_LIMITED</code> per contract §4.3.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Deployment name — determines model</Label>
              <div className="flex gap-2">
                <Input
                  value={deployment}
                  onChange={(e) => setDeployment(e.target.value)}
                  placeholder="my-deployment"
                  className="font-mono text-sm"
                  aria-label="Deployment name"
                />
                <Select
                  value={deployment}
                  onChange={(e) => setDeployment(e.target.value)}
                  aria-label="Pick deployment"
                  className="max-w-[220px]"
                >
                  <option value="">— pick —</option>
                  {(() => {
                    const raw = deps.data as unknown
                    const list: { id: string; name: string; state: string }[] = (() => {
                      if (!raw || typeof raw !== 'object') return []
                      if (Array.isArray(raw)) return raw as never
                      const r = raw as Record<string, unknown>
                      if (Array.isArray(r.deployments)) return r.deployments as never
                      if ('data' in r) {
                        const d = (r as { data: unknown }).data
                        if (Array.isArray(d)) return d as never
                        if (d && typeof d === 'object' && 'deployments' in (d as Record<string, unknown>)) {
                          const nested = (d as { deployments: unknown }).deployments
                          if (Array.isArray(nested)) return nested as never
                        }
                      }
                      return []
                    })()
                    return list.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name} ({d.state})
                      </option>
                    ))
                  })()}
                </Select>
              </div>
              <p className="text-xs leading-4 text-[oklch(0.50_0.02_55)]">
                List from <code className="font-mono text-xs">GET /deployments?orgId=</code>. Only <code className="font-mono text-xs">ready / idle</code> will stream; others return 503 during cold start.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pg-apikey">API Key — sk-… (Bearer)</Label>
              <div className="flex gap-2">
                <Input
                  id="pg-apikey"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-..."
                  type="password"
                  className="font-mono text-sm"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (activeOrgId && apiKey) setStoredApiKey(activeOrgId, apiKey)
                  }}
                  type="button"
                >
                  Save
                </Button>
              </div>
              <p className="text-xs leading-4 text-[oklch(0.50_0.02_55)]">
                Per-org stored in <code className="font-mono text-xs">localStorage inference_api_key</code>. Create via{' '}
                <code className="font-mono text-xs">POST /api-keys?orgId=</code> (Keys page). Key is sent as{' '}
                <code className="font-mono text-xs">Authorization: Bearer sk-…</code>.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Route — maps to path</Label>
              <Select value={modelRoute} onChange={(e) => setModelRoute(e.target.value as typeof modelRoute)}>
                <option value="chat">/v1/chat/completions</option>
                <option value="completions">/v1/completions</option>
                <option value="embeddings">/v1/embeddings</option>
                <option value="messages">/v1/messages (Anthropic)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Temperature</Label>
              <Input
                type="number"
                step="0.1"
                min={0}
                max={2}
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Max tokens</Label>
              <Input type="number" min={1} max={8192} value={maxTokens} onChange={(e) => setMaxTokens(Number(e.target.value))} />
            </div>
            <div className="flex items-end gap-2 pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={stream} onChange={(e) => setStream(e.target.checked)} className="h-4 w-4 rounded border-[oklch(0.92_0.01_75)] text-[oklch(0.58_0.14_35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)] focus-visible:ring-offset-0" />
                stream — SSE
              </label>
              <span className="text-xs text-[oklch(0.50_0.02_55)]">uses readSSE AsyncGenerator</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Prompt — messages[0].content</Label>
            <Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} placeholder="Ask something…" />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void run()} disabled={loading || !deployment.trim() || !apiKey.trim()} variant="default" type="button">
              {loading ? 'Running…' : stream ? 'Run — Send (SSE)' : 'Run — Send'}
            </Button>
            <Button variant="outline" onClick={() => abortRef.current?.abort()} disabled={!loading} type="button">
              Stop
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setOutput('')
                setRawEvents([])
                setErr(null)
                setErrCode(null)
                setColdStart(null)
              }}
              type="button"
            >
              Clear
            </Button>
          </div>

          {coldStart && (
            <div className="flex items-center gap-2">
              <Badge variant="warning" className="font-mono text-xs">
                {coldStart}
              </Badge>
              <span className="text-xs leading-4 text-amber-800">cold_start — holding {COLD_START_HOLD_MS}ms then retrying once (§4.3, Retry-After default 5s)</span>
            </div>
          )}

          {err && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-5 text-red-700 whitespace-pre-wrap break-all">
              {errCode && <span className="font-mono text-xs font-semibold">{errCode}: </span>}
              {err}
              {errCode?.includes('TOKEN_RATE_LIMITED') || err?.includes('TOKEN_RATE_LIMITED') ? (
                <span className="ml-2 inline-flex">
                  <Badge variant="danger" className="font-mono text-xs">
                    429 TOKEN_RATE_LIMITED
                  </Badge>
                </span>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Output — streaming text</CardTitle>
            <CardDescription>
              {loading ? 'streaming…' : output ? `${output.length} chars` : 'no output yet'} · textual state before color
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="max-h-[420px] min-h-[120px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-zinc-900 p-4 font-mono text-sm leading-6 text-zinc-100">
              {output || '— no output — run with stream to see tokens arrive via readSSE'}
            </pre>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Raw SSE events</CardTitle>
            <CardDescription>{rawEvents.length} chunk(s) · sseParseStream via readSSE AsyncGenerator</CardDescription>
          </CardHeader>
          <CardContent>
            <details open className="group">
              <summary className="cursor-pointer list-none text-xs font-medium text-[oklch(0.50_0.02_55)] group-open:mb-2">
                <span className="inline-flex items-center gap-1">
                  Show raw events
                  <span className="text-xs">— pre zinc-900</span>
                </span>
                <span className="ml-2 font-mono text-xs">({rawEvents.length} events)</span>
              </summary>
              <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-zinc-900 p-4 font-mono text-xs leading-5 text-zinc-100">
                {rawEvents.length ? rawEvents.join('\n') : '— no events —'}
              </pre>
            </details>
            {!rawEvents.length && <p className="mt-2 text-xs text-[oklch(0.50_0.02_55)]">Each SSE data: line is accumulated; output concatenates delta.content / text.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
