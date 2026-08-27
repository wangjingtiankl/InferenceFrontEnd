import { useState, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, gatewayFetch, readSSE, GatewayApiError, ApiError } from '@/lib/api'
import { getStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { Deployment } from '@/types/api'

export function Playground() {
  const { activeOrgId } = useOrg()
  const initialDep = new URLSearchParams(window.location.search).get('deployment') ?? ''
  const [deployment, setDeployment] = useState(initialDep)
  const [apiKey, setApiKey] = useState(activeOrgId ? getStoredApiKey(activeOrgId) ?? '' : '')
  const [modelRoute, setModelRoute] = useState<'chat'|'completions'|'embeddings'|'messages'>('chat')
  const [prompt, setPrompt] = useState('Hello, who are you?')
  const [stream, setStream] = useState(true)
  const [temperature, setTemperature] = useState(0.7)
  const [maxTokens, setMaxTokens] = useState(256)
  const [output, setOutput] = useState('')
  const [rawEvents, setRawEvents] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const deps = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: () => apiFetch<{ deployments: Deployment[] }>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  function persistKey() {
    if (activeOrgId && apiKey) setStoredApiKey(activeOrgId, apiKey)
  }

  async function run() {
    if (!deployment || !apiKey) { setErr('Need deployment name + API key (Bearer sk-…)'); return }
    setErr(null); setOutput(''); setRawEvents([]); setLoading(true)
    abortRef.current?.abort()
    const ac = new AbortController(); abortRef.current = ac
    persistKey()

    const body =
      modelRoute === 'chat' ? { model: deployment, messages: [{ role: 'user', content: prompt }], stream, temperature, max_tokens: maxTokens }
      : modelRoute === 'completions' ? { model: deployment, prompt, stream }
      : modelRoute === 'embeddings' ? { model: deployment, input: prompt }
      : { model: deployment, messages: [{ role: 'user', content: prompt }], stream }

    const path = modelRoute === 'chat' ? '/v1/chat/completions' : modelRoute === 'completions' ? '/v1/completions' : modelRoute === 'embeddings' ? '/v1/embeddings' : '/v1/messages'

    try {
      const res = await gatewayFetch(path, apiKey, body, ac.signal)
      // Handle cold-start 503 and rate-limit 429 with Retry-After
      if (res.status === 503 || res.status === 429) {
        const ra = res.headers.get('Retry-After')
        const j = await res.json().catch(()=> null) as unknown
        const code = j && typeof j === 'object' && 'error' in j ? (j as {error:{code:string}}).error.code : ''
        if (res.status === 503) {
          setErr(`Cold start in progress (503 ${code}). Retry-After: ${ra ?? 5}s — retrying automatically…`)
          await new Promise(r=> setTimeout(r, Number(ra ?? 5)*1000))
          // one retry
          const res2 = await gatewayFetch(path, apiKey, body, ac.signal)
          if (!res2.ok && !res2.headers.get('content-type')?.includes('text/event-stream')) {
            const t = await res2.text(); throw new Error(`${res2.status} ${t}`)
          }
          if (stream && res2.headers.get('content-type')?.includes('text/event-stream')) {
            await consumeSSE(res2)
          } else {
            setOutput(await res2.text())
          }
          return
        }
        if (res.status === 429) {
          throw new GatewayApiError({ type: 'rate_limit_error', message: `Rate limited — retry after ${ra ?? '?'}s`, code: code || 'api-gateway.TOKEN_RATE_LIMITED', param: null, retry_after: ra ? Number(ra): null }, 429)
        }
      }

      if (stream && res.headers.get('content-type')?.includes('text/event-stream')) {
        await consumeSSE(res)
      } else {
        if (!res.ok) {
          const t = await res.text(); throw new Error(`${res.status} ${t.slice(0,500)}`)
        }
        const text = await res.text()
        try { const j = JSON.parse(text); setOutput(JSON.stringify(j, null, 2)); setRawEvents([text]) } catch { setOutput(text) }
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') { setErr('Aborted'); return }
      const msg = e instanceof GatewayApiError ? `${e.code} (${e.type}): ${e.message} retry_after=${e.retryAfter ?? '—'}` : e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed'
      setErr(msg)
    } finally { setLoading(false) }
  }

  async function consumeSSE(res: Response) {
    let acc = ''
    for await (const data of readSSE(res)) {
      setRawEvents(prev => [...prev, data])
      try {
        const j = JSON.parse(data) as { choices?: { delta?: { content?: string }; text?: string }[]; delta?: { text?: string } }
        const delta = j.choices?.[0]?.delta?.content ?? j.choices?.[0]?.text ?? j.delta?.text ?? ''
        if (delta) { acc += delta; setOutput(acc) }
        else if (data.includes('"error"')) { acc += `\n[error] ${data}`; setOutput(acc) }
      } catch {
        acc += data; setOutput(acc)
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Playground</h1><Badge variant="outline">Gateway <code className="ml-1">POST /v1/*</code> · Bearer only</Badge></div>

      <Card>
        <CardHeader><CardTitle>Inference</CardTitle><CardDescription><code>model</code> = deployment <strong>name</strong> (not id). Cookie ignored on <code>/v1/*</code>. Handles <code>503 cold_start + Retry-After</code> and <code>429 token_rate_limited</code> per contract §4.3.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div><Label>Deployment name</Label>
              <div className="flex gap-2">
                <Input value={deployment} onChange={e=> setDeployment(e.target.value)} placeholder="my-deployment" className="font-mono text-sm" />
                <Select value={deployment} onChange={e=> setDeployment(e.target.value)}><option value="">— pick —</option>{deps.data?.deployments.map(d=> <option key={d.id} value={d.name}>{d.name} ({d.state})</option>)}</Select>
              </div>
              <div className="text-xs text-zinc-500 mt-1">List from <code>GET /deployments?orgId=</code>. <code>ready/idle</code> only will succeed.</div>
            </div>
            <div><Label>API Key (sk-…)</Label><div className="flex gap-2"><Input value={apiKey} onChange={e=> setApiKey(e.target.value)} placeholder="sk-..." type="password" className="font-mono text-sm" /><Button size="sm" variant="outline" onClick={persistKey}>Save</Button></div><div className="text-xs text-zinc-500 mt-1">Per-org stored in <code>localStorage inference_api_key</code>. Create via <code>POST /api-keys?orgId=</code> (Keys page).</div></div>
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <div><Label>Route</Label><Select value={modelRoute} onChange={e=> setModelRoute(e.target.value as never)}><option value="chat">/v1/chat/completions</option><option value="completions">/v1/completions</option><option value="embeddings">/v1/embeddings</option><option value="messages">/v1/messages (Anthropic)</option></Select></div>
            <div><Label>Temperature</Label><Input type="number" step="0.1" min={0} max={2} value={temperature} onChange={e=> setTemperature(Number(e.target.value))} /></div>
            <div><Label>Max tokens</Label><Input type="number" value={maxTokens} onChange={e=> setMaxTokens(Number(e.target.value))} /></div>
            <div className="flex items-end gap-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={stream} onChange={e=> setStream(e.target.checked)} /> stream (SSE)</label></div>
          </div>
          <div><Label>Prompt / Messages[0].content</Label><Textarea value={prompt} onChange={e=> setPrompt(e.target.value)} rows={3} /></div>
          <div className="flex gap-2">
            <Button onClick={run} disabled={loading || !deployment || !apiKey}>{loading ? 'Running…' : stream ? 'Send (SSE)' : 'Send'}</Button>
            <Button variant="outline" onClick={()=> abortRef.current?.abort()} disabled={!loading}>Abort</Button>
            <Button variant="ghost" onClick={()=> { setOutput(''); setRawEvents([]); setErr(null)}}>Clear</Button>
          </div>
          {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700 whitespace-pre-wrap">{err}</div>}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Output</CardTitle></CardHeader><CardContent><pre className="max-h-[400px] overflow-auto whitespace-pre-wrap rounded bg-zinc-900 p-4 text-sm text-zinc-100">{output || '—'}</pre></CardContent></Card>
        <Card><CardHeader><CardTitle>Raw SSE events</CardTitle><CardDescription>{rawEvents.length} chunks</CardDescription></CardHeader><CardContent><pre className="max-h-[400px] overflow-auto rounded bg-zinc-50 p-3 text-xs">{rawEvents.join('\n') || '—'}</pre></CardContent></Card>
      </div>
    </div>
  )
}
