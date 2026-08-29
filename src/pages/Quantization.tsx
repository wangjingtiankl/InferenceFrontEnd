import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { ChevronRight, ChevronDown } from 'lucide-react'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import type { QuantizationOption, ModelVersion, Model } from '@/types/api'

type OptionsResponse = { options: QuantizationOption[] }
function extractModels(raw: unknown): Model[] {
  if (!raw || typeof raw !== 'object') return []
  if (Array.isArray(raw)) return raw as Model[]
  const r = raw as Record<string, unknown>
  if ('models' in r && Array.isArray(r.models)) return r.models as Model[]
  if ('data' in r) {
    const d = r.data
    if (Array.isArray(d)) return d as Model[]
    if (d && typeof d === 'object' && 'models' in (d as Record<string, unknown>)) {
      const v = (d as Record<string, unknown>).models
      if (Array.isArray(v)) return v as Model[]
    }
  }
  return []
}
function extractVersions(raw: unknown): ModelVersion[] {
  if (!raw || typeof raw !== 'object') return []
  if (Array.isArray(raw)) return raw as ModelVersion[]
  const r = raw as Record<string, unknown>
  if ('versions' in r && Array.isArray(r.versions)) return r.versions as ModelVersion[]
  if ('data' in r) {
    const d = r.data
    if (Array.isArray(d)) return d as ModelVersion[]
    if (d && typeof d === 'object' && 'versions' in (d as Record<string, unknown>)) {
      const v = (d as Record<string, unknown>).versions
      if (Array.isArray(v)) return v as ModelVersion[]
    }
  }
  return []
}
function unwrapVersion(raw: unknown): ModelVersion | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.version && typeof r.version === 'object' && 'id' in (r.version as object)) return r.version as ModelVersion
  if (r.data && typeof r.data === 'object') {
    const d = r.data as Record<string, unknown>
    if (d.version && typeof d.version === 'object') return d.version as ModelVersion
    if ('id' in d && 'lineageType' in d) return d as unknown as ModelVersion
  }
  if ('id' in r && 'lineageType' in r) return r as unknown as ModelVersion
  return null
}
const EMPTY = 'No options for this version — try another available version.'
export function Quantization() {
  const { activeOrgId } = useOrg()
  const [searchParams, setSearchParams] = useSearchParams()
  const [modelId, setModelId] = useState(() => searchParams.get('modelId') ?? '')
  const [versionId, setVersionId] = useState(() => searchParams.get('versionId') ?? '')
  const [preMethod, setPreMethod] = useState<'awq' | 'gptq' | 'gguf'>('awq')
  const [bits, setBits] = useState<4 | 8>(4)
  const [selectMethod, setSelectMethod] = useState<'bitsandbytes_4bit' | 'fp8'>('bitsandbytes_4bit')
  const [result, setResult] = useState<unknown>(null)
  const [derived, setDerived] = useState<ModelVersion | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const resultRef = useRef<HTMLDivElement>(null)
  const modelsQ = useQuery({ queryKey: ['models', activeOrgId], queryFn: () => apiFetch<unknown>('/models', { orgId: activeOrgId ?? undefined }), enabled: !!activeOrgId })
  const versionsQ = useQuery({ queryKey: ['model-versions', modelId, activeOrgId], queryFn: () => apiFetch<unknown>(`/models/${modelId}/versions`, { orgId: activeOrgId ?? undefined }), enabled: !!activeOrgId && !!modelId })
  const opts = useQuery({ queryKey: ['quant-options', versionId, activeOrgId], queryFn: () => apiFetch<OptionsResponse>(`/quantization/options/${versionId}`, { orgId: activeOrgId ?? undefined }), enabled: !!versionId && !!activeOrgId })
  const pre = useMutation({
    mutationFn: () => apiFetch<unknown>('/quantization/pre-quantize', { method: 'POST', body: JSON.stringify({ orgId: activeOrgId, versionId, method: preMethod, bits }) }),
    onSuccess: (data) => { setErr(null); setResult(data); setDerived(unwrapVersion(data)); setConfirmOpen(false) },
    onError: (e) => { setResult(null); setDerived(null); setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed') },
  })
  const sel = useMutation({
    mutationFn: () => apiFetch<unknown>('/quantization/select', { method: 'POST', body: JSON.stringify({ orgId: activeOrgId, versionId, method: selectMethod }) }),
    onSuccess: (data) => { setErr(null); setResult(data); setDerived(unwrapVersion(data)) },
    onError: (e) => { setResult(null); setDerived(null); setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed') },
  })
  const pending = pre.isPending || sel.isPending
  useEffect(() => {
    const next = new URLSearchParams()
    if (modelId) next.set('modelId', modelId)
    if (versionId) next.set('versionId', versionId)
    const curr = searchParams.toString(), nxt = next.toString()
    if (curr !== nxt) setSearchParams(next, { replace: true })
  }, [modelId, versionId]) // eslint-disable-line react-hooks/exhaustive-deps
  const versions = extractVersions(versionsQ.data as unknown)
  const models = extractModels(modelsQ.data as unknown)
  const prevModelRef = useRef(modelId)
  useEffect(() => {
    if (prevModelRef.current !== modelId) {
      prevModelRef.current = modelId
      if (versionId && versions.length > 0 && !versions.some((v) => v.id === versionId)) setVersionId('')
      setDerived(null); setResult(null); setErr(null); setConfirmOpen(false)
    }
  }, [modelId, versionId, versions])
  const prevVerRef = useRef(versionId)
  useEffect(() => {
    if (prevVerRef.current !== versionId) { prevVerRef.current = versionId; setDerived(null); setResult(null); setErr(null); setConfirmOpen(false) }
  }, [versionId])
  useEffect(() => {
    if (!pending) { setStartedAt(null); setElapsed(0); return }
    if (startedAt === null) setStartedAt(Date.now())
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - (startedAt ?? Date.now())) / 1000)), 1000)
    return () => window.clearInterval(id)
  }, [pending, startedAt])
  useEffect(() => { if (derived || result) { resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); resultRef.current?.focus() } }, [derived, result])
  const handleCopyOrg = async () => {
    if (!activeOrgId) return
    try { await navigator.clipboard.writeText(activeOrgId); setCopied(true); window.setTimeout(() => setCopied(false), 1500) } catch { setCopied(false) }
  }
  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>
  const options = opts.data?.options ?? []
  const preOptions = options.filter((o) => ['awq', 'gptq', 'gguf'].includes(o.method))
  const rtOptions = options.filter((o) => ['bitsandbytes_4bit', 'fp8'].includes(o.method))
  const baseline = options.length ? Math.max(...options.map((o) => o.estimatedVramMb)) : null
  const selectedPre = preOptions.find((o) => o.method === preMethod && o.bits === bits) ?? null
  const selectedRt = rtOptions.find((o) => o.method === selectMethod) ?? null
  const statusText = [opts.isFetching ? 'Fetching options' : opts.isSuccess ? `Loaded ${options.length} options` : '', opts.isError ? 'Failed to fetch options' : '', pre.isPending ? `Baking pre-quantize ${elapsed}s` : '', sel.isPending ? `Applying realtime quant ${elapsed}s` : '', err ? `Error ${err}` : '', derived ? `Derived ${derived.id} ${derived.lifecycleState ?? ''}` : result ? 'Result ready' : ''].filter(Boolean).join(' · ')
  const shortOrg = activeOrgId ? `${activeOrgId.slice(0, 8)}…` : '—'
  const handleFetch = () => { if (!versionId.trim() || !activeOrgId) return; setErr(null); void opts.refetch() }
  const handlePreClick = () => { if (!versionId.trim()) return; if (!confirmOpen) { setConfirmOpen(true); return }; setErr(null); void pre.mutateAsync().catch(() => {}) }
  const handleDismiss = () => { setResult(null); setDerived(null); setErr(null); setConfirmOpen(false) }
  return (
    <div className="space-y-6">
      <div aria-live="polite" aria-atomic="true" className="sr-only">{statusText}</div>
      <header className="space-y-2">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-[1.1] tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">量化 Quantization</h1>
        <p className="max-w-[65ch] text-sm leading-6 text-[oklch(0.50_0.02_55)]">Compress a <span className="font-mono text-xs text-[oklch(0.21_0.015_55)]">versionId</span> for deployment.<span className="font-medium text-[oklch(0.21_0.015_55)]"> Pre-quantize</span> (<span className="font-mono text-xs">awq / gptq / gguf</span>) bakes weights into a derived version with <code className="break-all rounded bg-[oklch(0.98_0.012_75)] px-1 py-0.5 font-mono text-xs">lineageType: quantize</code> and <code className="break-all rounded bg-[oklch(0.98_0.012_75)] px-1 py-0.5 font-mono text-xs">parentVersionId</code> pointing to the source — deploy the derived id.<span className="font-medium text-[oklch(0.21_0.015_55)]"> Select</span> (<span className="font-mono text-xs">bitsandbytes_4bit / fp8</span>) is realtime — no derived version, the runtime quantizes on load.</p>
      </header>
      <Card>
        <CardHeader><CardTitle>Options</CardTitle><CardDescription>View quantization options for the selected version. Shows estimated memory and available methods.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="quant-modelId">modelId</Label>
              <div className="flex gap-2">
                <Input id="quant-modelId" value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId('') }} placeholder="select or paste" className="flex-1 overflow-hidden font-mono text-xs" aria-busy={modelsQ.isLoading} />
                <Select id="quant-model-select" value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId('') }} className="w-32 shrink-0 overflow-hidden font-mono text-xs" aria-label="Pick model" aria-busy={modelsQ.isLoading}>
                  <option value="">{modelsQ.isLoading ? 'Loading…' : '— select —'}</option>
                  {models.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.id.slice(0, 8)}</option>)}
                </Select>
              </div>
              {modelsQ.isLoading && <div className="flex h-9 items-center gap-2 rounded-md border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3" aria-busy="true"><div className="h-3 w-3 animate-pulse rounded-full bg-[oklch(0.92_0.01_75)]" /><span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">Loading models…</span></div>}
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="quant-versionId">versionId</Label>
              <div className="flex gap-2">
                <Input id="quant-versionId" value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder="available version or derived" className="flex-1 overflow-hidden font-mono text-xs" disabled={!modelId} />
                <Select id="quant-version-select" value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 overflow-hidden font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label="Pick version" aria-busy={versionsQ.isLoading}>
                  <option value="">{!modelId ? '— pick model —' : versionsQ.isLoading ? 'Loading…' : '— available —'}</option>
                  {versions.filter((v) => v.lifecycleState === 'available').map((v) => <option key={v.id} value={v.id}>{v.id.slice(0, 8)} · {v.lifecycleState}</option>)}
                </Select>
                <Button variant="outline" onClick={handleFetch} disabled={!versionId.trim() || opts.isFetching} className="shrink-0"> {opts.isFetching ? 'Loading…' : 'Fetch'} </Button>
              </div>
              {versionsQ.isLoading && modelId && <div className="flex h-9 items-center gap-2 rounded-md border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3" aria-busy="true"><div className="h-3 w-3 animate-pulse rounded-full bg-[oklch(0.92_0.01_75)]" /><span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">Loading versions…</span></div>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 break-all font-mono text-xs text-[oklch(0.50_0.02_55)]">
            <span title={activeOrgId} className="inline-flex items-center gap-1">orgId <span className="text-[oklch(0.21_0.015_55)]">{shortOrg}</span><button type="button" onClick={handleCopyOrg} className="rounded border border-[oklch(0.92_0.01_75)] bg-white px-1.5 py-0.5 text-xs font-medium text-[oklch(0.21_0.015_55)] hover:bg-[oklch(0.98_0.012_75)] transition-colors" title={activeOrgId}>{copied ? 'Copied!' : 'Copy'}</button></span>
            <span className="hidden sm:inline" aria-hidden="true">·</span><span><code className="break-all font-mono text-xs">/quantization/options/{'{'}versionId{'}'}</code></span>
          </div>
          {versionId && modelId && <p className="break-all font-mono text-xs text-[oklch(0.50_0.02_55)]">Provenance — derived versions persist with <code className="font-mono text-xs">parentVersionId</code> = source <span aria-hidden="true">·</span> via <span className="text-[oklch(0.21_0.015_55)]">{modelId.slice(0, 8)}…</span></p>}
          {opts.isError && <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{opts.error instanceof ApiError ? `${opts.error.code}: ${opts.error.message}` : opts.error instanceof Error ? opts.error.message : 'Failed to fetch options'}</div>}
          {opts.isFetching && !opts.data ? (
            <div className="space-y-2" aria-busy="true"><div className="flex items-center gap-2 font-mono text-xs text-[oklch(0.50_0.02_55)]"><span className="h-3 w-3 animate-pulse rounded-full bg-[oklch(0.92_0.01_75)]" />Fetching options…</div><div className="grid gap-3 md:grid-cols-2"><div className="h-24 animate-pulse rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)]" /><div className="h-24 animate-pulse rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)]" /></div></div>
          ) : opts.data ? (
            <div className="space-y-3">
              {baseline !== null && options.length > 0 && (
                <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">
                  <span className="text-[oklch(0.21_0.015_55)]">Source ~{baseline} MB</span>
                  {preOptions.slice(0, 2).map((o) => { const s = baseline - o.estimatedVramMb, pct = Math.round((s / baseline) * 100); return <span key={`cmp-${o.method}-${o.bits}`} className="ml-2"><span aria-hidden="true">→</span> {o.method} {o.bits}b {o.estimatedVramMb} MB (−{pct}%)</span> })}
                  {rtOptions.slice(0, 1).map((o) => { const s = baseline - o.estimatedVramMb, pct = Math.round((s / baseline) * 100); return <span key={`cmp-rt-${o.method}`} className="ml-2"><span aria-hidden="true">·</span> {o.method} {o.estimatedVramMb} MB (−{pct}%)</span> })}
                </div>
              )}
              {opts.isFetching && <div className="flex items-center gap-2 font-mono text-xs text-[oklch(0.50_0.02_55)]" aria-busy="true"><span className="h-3 w-3 animate-pulse rounded-full bg-[oklch(0.92_0.01_75)]" />Fetching options…</div>}
              {options.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-2"><div className="text-xs font-medium tracking-wide text-[oklch(0.21_0.015_55)]">Pre-quantize — derived version <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">(awq / gptq / gguf)</span></div>
                    {preOptions.length ? <div className="grid gap-2">{preOptions.map((o) => { const pct = baseline ? Math.round(((baseline - o.estimatedVramMb) / baseline) * 100) : 0; return <div key={`${o.method}-${o.bits}`} className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-3"><div className="font-mono text-xs font-medium text-[oklch(0.21_0.015_55)]">{o.method} <span aria-hidden="true">·</span> {o.bits}b</div><div className="font-mono text-xs text-[oklch(0.50_0.02_55)]">{o.estimatedVramMb} MB est. VRAM {baseline !== null && baseline !== o.estimatedVramMb ? `· −${pct}% vs source` : ''}</div></div> })}</div> : <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-xs text-[oklch(0.50_0.02_55)]">{EMPTY}</div>}
                  </div>
                  <div className="space-y-2"><div className="text-xs font-medium tracking-wide text-[oklch(0.21_0.015_55)]">Realtime — no derived version <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">(bitsandbytes / fp8)</span></div>
                    {rtOptions.length ? <div className="grid gap-2">{rtOptions.map((o) => { const pct = baseline ? Math.round(((baseline - o.estimatedVramMb) / baseline) * 100) : 0; return <div key={`${o.method}-${o.bits}`} className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-3"><div className="font-mono text-xs font-medium text-[oklch(0.21_0.015_55)]">{o.method} <span aria-hidden="true">·</span> {o.bits}b</div><div className="font-mono text-xs text-[oklch(0.50_0.02_55)]">{o.estimatedVramMb} MB est. VRAM {baseline !== null && baseline !== o.estimatedVramMb ? `· −${pct}%` : ''}</div></div> })}</div> : <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-xs text-[oklch(0.50_0.02_55)]">{EMPTY}</div>}
                  </div>
                </div>
              ) : <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">{EMPTY}</div>}
              <details className="group rounded bg-zinc-900"><summary className="cursor-pointer p-3 text-xs text-zinc-100 list-none flex items-center justify-between"><span>Raw JSON — {options.length} options</span><span className="font-mono text-zinc-400 group-open:hidden" aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /></span><span className="font-mono text-zinc-400 hidden group-open:inline" aria-hidden="true"><ChevronDown className="h-3.5 w-3.5" aria-hidden="true" /></span></summary><pre className="overflow-auto rounded-b p-3 text-xs leading-5 text-zinc-100 font-mono border-t border-zinc-800">{JSON.stringify(opts.data, null, 2)}</pre></details>
            </div>
          ) : <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">Enter a <span className="font-mono text-xs">versionId</span> and fetch options. The response distinguishes<span className="font-mono text-xs"> awq / gptq / gguf</span> (pre-quantize <span aria-hidden="true">→</span> derived version) from <span className="font-mono text-xs">bitsandbytes_4bit / fp8</span> (realtime, runtime-handled).</div>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Quantize</CardTitle><CardDescription className="break-all whitespace-pre-wrap break-words">Two paths for the same source version. Org is fixed to the active org; IDs are mono.</CardDescription></CardHeader>
        <CardContent>
          <div className={`grid gap-4 md:grid-cols-2 ${pending ? 'opacity-50 pointer-events-none' : ''}`}>
            <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)]/60 p-4 space-y-3">
              <div><h3 className="font-serif text-sm font-bold leading-none tracking-tight text-[oklch(0.21_0.015_55)]">Pre-quantize</h3><p className="mt-1 text-xs leading-4 text-[oklch(0.50_0.02_55)]">Creates a derived version with quantized weights.</p></div>
              <div className="grid gap-3 grid-cols-2">
                <div className="space-y-1"><Label htmlFor="quant-pre-method">method</Label><Select id="quant-pre-method" value={preMethod} onChange={(e) => setPreMethod(e.target.value as never)} disabled={pending} className="font-mono text-xs"><option value="awq">awq — activation-aware (GPU)</option><option value="gptq">gptq — weight-only (GPU)</option><option value="gguf">gguf — CPU/edge</option></Select>{opts.data && selectedPre ? <span className="block font-mono text-xs leading-4 text-[oklch(0.50_0.02_55)]">{selectedPre.estimatedVramMb} MB{baseline !== null ? ` · −${Math.round(((baseline - selectedPre.estimatedVramMb) / baseline) * 100)}% vs ${baseline} MB` : ''}</span> : <span className="block font-mono text-xs leading-4 text-[oklch(0.50_0.02_55)]">awq/gptq for A100, gguf for CPU</span>}</div>
                <div className="space-y-1"><Label htmlFor="quant-pre-bits">bits</Label><Select id="quant-pre-bits" value={String(bits)} onChange={(e) => setBits(Number(e.target.value) as 4 | 8)} disabled={pending} className="font-mono text-xs"><option value="4">4 — halves VRAM</option><option value="8">8 — ~30% save</option></Select>{opts.data && selectedPre ? <span className="block font-mono text-xs leading-4 text-[oklch(0.50_0.02_55)]">{selectedPre.method} {selectedPre.bits}b ready</span> : null}</div>
              </div>
              {opts.data && !selectedPre && <div className="rounded border border-amber-200 bg-amber-50 p-2 font-mono text-xs text-amber-800">No {preMethod} {bits}b option for this version — choose another combo or version.</div>}
              {confirmOpen ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2"><p className="font-mono text-xs leading-4 text-amber-800">Creates derived version with <code className="font-mono text-xs">parentVersionId={versionId || '—'}</code> — billable storage.</p><div className="flex gap-2"><Button variant="outline" onClick={() => setConfirmOpen(false)} className="flex-1">Cancel</Button><Button onClick={() => void pre.mutateAsync().catch(() => {})} disabled={!versionId.trim() || pre.isPending} className="flex-1">{pre.isPending ? `Baking… ${elapsed}s` : 'Confirm bake'}</Button></div></div>
              ) : <><Button onClick={handlePreClick} disabled={!versionId.trim() || pre.isPending || sel.isPending} className="w-full">{pre.isPending ? `Baking… ${elapsed}s` : 'Pre-quantize → derived version'}</Button>{pending && <p className="font-mono text-xs text-[oklch(0.50_0.02_55)]" aria-live="polite">{pre.isPending ? `Baking… ${elapsed}s` : sel.isPending ? `Selecting… ${elapsed}s` : ''}</p>}</>}
            </div>
            <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-4 space-y-3">
              <div><h3 className="font-serif text-sm font-bold leading-none tracking-tight text-[oklch(0.21_0.015_55)]">Select</h3><p className="mt-1 text-xs leading-4 text-[oklch(0.50_0.02_55)]">Applies quantization at runtime — no new version.</p></div>
              <div className="space-y-1"><Label htmlFor="quant-sel-method">method</Label><Select id="quant-sel-method" value={selectMethod} onChange={(e) => setSelectMethod(e.target.value as never)} disabled={pending} className="font-mono text-xs"><option value="bitsandbytes_4bit">bitsandbytes_4bit — runtime 4bit</option><option value="fp8">fp8 — runtime 8bit</option></Select>{opts.data && selectedRt ? <span className="block font-mono text-xs leading-4 text-[oklch(0.50_0.02_55)]">{selectedRt.estimatedVramMb} MB{baseline !== null ? ` · −${Math.round(((baseline - selectedRt.estimatedVramMb) / baseline) * 100)}%` : ''}</span> : <span className="block font-mono text-xs leading-4 text-[oklch(0.50_0.02_55)]">no derived version — quantizes on load</span>}</div>
              {opts.data && !selectedRt && rtOptions.length === 0 && <div className="rounded border border-amber-200 bg-amber-50 p-2 font-mono text-xs text-amber-800">{EMPTY}</div>}
              {opts.data && !selectedRt && rtOptions.length > 0 && <div className="rounded border border-amber-200 bg-amber-50 p-2 font-mono text-xs text-amber-800">No {selectMethod} option for this version — try another method.</div>}
              <Button variant="outline" onClick={() => { setErr(null); void sel.mutateAsync().catch(() => {}) }} disabled={!versionId.trim() || sel.isPending || pre.isPending} className="w-full">{sel.isPending ? `Selecting… ${elapsed}s` : 'Select realtime quant'}</Button>
            </div>
          </div>
        </CardContent>
      </Card>
      {(result != null || err) && (
        <div ref={resultRef} tabIndex={-1} className="focus:outline-none focus:ring-2 focus:ring-[oklch(0.58_0.14_35)] rounded-2xl">
          <Card>
            <CardHeader><CardTitle>Result</CardTitle><CardDescription>{derived ? 'Derived version created — lineage quantize' : 'Raw response · check error envelope'}</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              {err && <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700 break-all font-mono text-xs">{err}</div>}
              {result != null && (
                <>
                  <pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs leading-5 text-zinc-100 font-mono">{JSON.stringify(result, null, 2)}</pre>
                  {derived && <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 space-y-2"><div className="font-mono text-xs text-[oklch(0.21_0.015_55)]">derived version <span className="font-mono text-xs font-bold text-[oklch(0.58_0.14_35)] break-all">{derived.id}</span></div><div className="font-mono text-xs text-[oklch(0.50_0.02_55)] break-all">model {derived.modelId} · lineage {derived.lineageType} · parent {derived.parentVersionId ?? '—'} · {derived.lifecycleState}</div><div className="flex flex-wrap gap-2 pt-1"><Link to={`/deployments/new?modelId=${derived.modelId}&versionId=${derived.id}`} className="inline-flex h-9 items-center justify-center rounded-xl bg-[oklch(0.58_0.14_35)] px-4 text-sm font-medium text-white shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)] hover:bg-[oklch(0.52_0.14_35)] transition-colors">Deploy derived</Link><Link to={`/models/${derived.modelId}`} className="inline-flex h-9 items-center justify-center rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-4 text-sm font-medium text-[oklch(0.21_0.015_55)] hover:bg-[oklch(0.98_0.012_75)] transition-colors">View versions</Link><Button variant="outline" onClick={handleDismiss}>Dismiss</Button></div></div>}
                  {derived == null && <div className="flex gap-2"><Button variant="outline" onClick={handleDismiss}>Dismiss</Button></div>}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
