import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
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

export function Quantization() {
  const { activeOrgId } = useOrg()
  const [modelId, setModelId] = useState('')
  const [versionId, setVersionId] = useState('')
  const [preMethod, setPreMethod] = useState<'awq' | 'gptq' | 'gguf'>('awq')
  const [bits, setBits] = useState<4 | 8>(4)
  const [selectMethod, setSelectMethod] = useState<'bitsandbytes_4bit' | 'fp8'>('bitsandbytes_4bit')
  const [result, setResult] = useState<unknown>(null)
  const [derived, setDerived] = useState<ModelVersion | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const modelsQ = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: () => apiFetch<unknown>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const versionsQ = useQuery({
    queryKey: ['model-versions', modelId, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/models/${modelId}/versions`, { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && !!modelId,
  })

  const opts = useQuery({
    queryKey: ['quant-options', versionId, activeOrgId],
    queryFn: () => apiFetch<OptionsResponse>(`/quantization/options/${versionId}`, { orgId: activeOrgId ?? undefined }),
    enabled: false,
  })

  const pre = useMutation({
    mutationFn: () =>
      apiFetch<unknown>('/quantization/pre-quantize', {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId, versionId, method: preMethod, bits }),
      }),
    onSuccess: (data) => {
      setErr(null)
      setResult(data)
      setDerived(unwrapVersion(data))
    },
    onError: (e) => {
      setResult(null)
      setDerived(null)
      setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed')
    },
  })

  const sel = useMutation({
    mutationFn: () =>
      apiFetch<unknown>('/quantization/select', {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId, versionId, method: selectMethod }),
      }),
    onSuccess: (data) => {
      setErr(null)
      setResult(data)
      setDerived(unwrapVersion(data))
    },
    onError: (e) => {
      setResult(null)
      setDerived(null)
      setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed')
    },
  })

  const handleFetch = () => {
    if (!versionId.trim() || !activeOrgId) return
    setErr(null)
    void opts.refetch()
  }

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  const options = opts.data?.options ?? []
  const preOptions = options.filter((o) => ['awq', 'gptq', 'gguf'].includes(o.method))
  const rtOptions = options.filter((o) => ['bitsandbytes_4bit', 'fp8'].includes(o.method))

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-[1.1] tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
          量化 Quantization
        </h1>
        <p className="max-w-[65ch] text-sm leading-6 text-[oklch(0.50_0.02_55)]">
          Compress a <span className="font-mono text-xs text-[oklch(0.21_0.015_55)]">versionId</span> for deployment.
          <span className="font-medium text-[oklch(0.21_0.015_55)]"> Pre-quantize</span> (<span className="font-mono text-xs">awq / gptq / gguf</span>) bakes
          weights into a derived version with{' '}
          <code className="break-all rounded bg-[oklch(0.98_0.012_75)] px-1 py-0.5 font-mono text-xs">lineageType: quantize</code>{' '}
          and <code className="break-all rounded bg-[oklch(0.98_0.012_75)] px-1 py-0.5 font-mono text-xs">parentVersionId</code> pointing to the source — deploy the derived id.
          <span className="font-medium text-[oklch(0.21_0.015_55)]"> Select</span> (
          <span className="font-mono text-xs">bitsandbytes_4bit / fp8</span>) is realtime — no derived version, the runtime
          quantizes on load.
        </p>
      </header>

      {/* Options */}
      <Card>
        <CardHeader>
          <CardTitle>Options</CardTitle>
          <CardDescription className="break-all whitespace-pre-wrap break-words">
            <code className="break-all font-mono text-xs">GET /quantization/options/:versionId?orgId=</code> — lists
            candidates with <code className="break-all font-mono text-xs">estimatedVramMb</code>. Pre-quantize methods reduce VRAM by
            storing quantized weights; realtime methods keep full weights and quantize at inference.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="quant-modelId">modelId</Label>
              <div className="flex gap-2">
                <Input id="quant-modelId" value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); }} placeholder="select or paste" className="flex-1 overflow-hidden font-mono text-xs" />
                <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); }} className="w-32 shrink-0 overflow-hidden font-mono text-xs" aria-label="Pick model">
                  <option value="">{modelsQ.isLoading ? 'Loading…' : '— select —'}</option>
                  {extractModels(modelsQ.data as unknown).map((m) => (
                    <option key={m.id} value={m.id}>{m.name} · {m.id.slice(0, 8)}</option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="quant-versionId">versionId</Label>
              <div className="flex gap-2">
                <Input id="quant-versionId" value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder="available version or derived" className="flex-1 overflow-hidden font-mono text-xs" disabled={!modelId} />
                <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 overflow-hidden font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label="Pick version">
                  <option value="">{!modelId ? '— pick model —' : versionsQ.isLoading ? 'Loading…' : '— available —'}</option>
                  {extractVersions(versionsQ.data as unknown).filter(v=>v.lifecycleState==='available').map((v) => (
                    <option key={v.id} value={v.id}>{v.id.slice(0, 8)} · {v.lifecycleState}</option>
                  ))}
                </Select>
                <Button variant="outline" size="sm" onClick={handleFetch} disabled={!versionId.trim() || opts.isFetching} className="shrink-0">
                  {opts.isFetching ? 'Loading…' : 'Fetch'}
                </Button>
              </div>
            </div>
          </div>
          <p className="break-all font-mono text-xs text-[oklch(0.50_0.02_55)]">
            orgId <span className="break-all font-mono text-xs text-[oklch(0.21_0.015_55)]">{activeOrgId}</span> · pick model → version (available) or paste ULID · buildUrl{' '}
            <code className="break-all font-mono text-xs">/quantization/options/{'{'}versionId{'}'}?orgId=</code>
          </p>

          {opts.isError && (
            <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {opts.error instanceof ApiError
                ? `${opts.error.code}: ${opts.error.message}`
                : opts.error instanceof Error
                  ? opts.error.message
                  : 'Failed to fetch options'}
            </div>
          )}

          {opts.data ? (
            <div className="space-y-3">
              <pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs leading-5 text-zinc-100 font-mono">
                {JSON.stringify(opts.data, null, 2)}
              </pre>
              {options.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <div className="text-xs font-medium tracking-wide text-[oklch(0.21_0.015_55)]">
                      Pre-quantize — derived version{' '}
                      <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">(awq / gptq / gguf)</span>
                    </div>
                    {preOptions.length ? (
                      <div className="grid gap-2">
                        {preOptions.map((o) => (
                          <div
                            key={`${o.method}-${o.bits}`}
                            className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-3"
                          >
                            <div className="font-mono text-xs font-medium text-[oklch(0.21_0.015_55)]">
                              {o.method} · {o.bits}b
                            </div>
                            <div className="font-mono text-xs text-[oklch(0.50_0.02_55)]">{o.estimatedVramMb} MB est. VRAM</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-xs text-[oklch(0.50_0.02_55)]">
                        No pre-quantize options for this version.
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-medium tracking-wide text-[oklch(0.21_0.015_55)]">
                      Realtime — no derived version{' '}
                      <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">(bitsandbytes / fp8)</span>
                    </div>
                    {rtOptions.length ? (
                      <div className="grid gap-2">
                        {rtOptions.map((o) => (
                          <div
                            key={`${o.method}-${o.bits}`}
                            className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-3"
                          >
                            <div className="font-mono text-xs font-medium text-[oklch(0.21_0.015_55)]">
                              {o.method} · {o.bits}b
                            </div>
                            <div className="font-mono text-xs text-[oklch(0.50_0.02_55)]">{o.estimatedVramMb} MB est. VRAM</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-xs text-[oklch(0.50_0.02_55)]">
                        No realtime options for this version.
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
                  No options returned.
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4 text-sm text-[oklch(0.50_0.02_55)]">
              Enter a <span className="font-mono text-xs">versionId</span> and fetch options. The response distinguishes
              <span className="font-mono text-xs"> awq / gptq / gguf</span> (pre-quantize → derived version) from{' '}
              <span className="font-mono text-xs">bitsandbytes_4bit / fp8</span> (realtime, runtime-handled).
            </div>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quantize</CardTitle>
          <CardDescription className="break-all whitespace-pre-wrap break-words">
            Two paths for the same source version. Org is fixed to the active org; IDs are mono.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {/* Pre-quantize */}
            <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)]/60 p-4 space-y-3">
              <div>
                <h3 className="font-serif text-sm font-bold leading-none tracking-tight text-[oklch(0.21_0.015_55)]">
                  Pre-quantize
                </h3>
                <p className="mt-1 break-all font-mono text-xs leading-4 text-[oklch(0.50_0.02_55)]">
                  <code className="break-all font-mono text-xs">POST /quantization/pre-quantize {'{'}orgId, versionId, method, bits{'}'}</code> → derived version
                  <code className="ml-1 break-all rounded bg-white px-1 py-0.5 font-mono text-xs">lineageType: quantize</code>
                </p>
              </div>
              <div className="grid gap-3 grid-cols-2">
                <div>
                  <Label>method</Label>
                  <Select value={preMethod} onChange={(e) => setPreMethod(e.target.value as never)}>
                    <option value="awq">awq — GPU bake</option>
                    <option value="gptq">gptq — GPU bake</option>
                    <option value="gguf">gguf — CPU/edge bake</option>
                  </Select>
                  <span className="block font-mono text-xs leading-4 text-[oklch(0.50_0.02_55)]">awq/gptq for A100, gguf for CPU — bakes into derived version</span>
                </div>
                <div>
                  <Label>bits</Label>
                  <Select value={String(bits)} onChange={(e) => setBits(Number(e.target.value) as 4 | 8)}>
                    <option value="4">4 — halves VRAM</option>
                    <option value="8">8 — ~30% save</option>
                  </Select>
                </div>
              </div>
              <div className="font-mono text-xs text-[oklch(0.50_0.02_55)] break-all">
                versionId <span className="text-[oklch(0.21_0.015_55)]">{versionId || '—'}</span>
                {modelId ? <span className="ml-2 text-[oklch(0.62_0.07_145)]">via {modelId.slice(0, 8)}…</span> : null}
              </div>
              <Button
                onClick={() => {
                  setErr(null)
                  void pre.mutateAsync().catch(() => {})
                }}
                disabled={!versionId.trim() || pre.isPending}
                className="w-full"
              >
                {pre.isPending ? 'Quantizing…' : 'Pre-quantize → derived version'}
              </Button>
              <p className="text-xs leading-4 text-[oklch(0.50_0.02_55)]">
                Creates a new version under the same model with{' '}
                <code className="break-all font-mono text-xs">parentVersionId = {versionId || 'source'}</code>. Deploy the derived id,
                not the source.
              </p>
            </div>

            {/* Select */}
            <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-4 space-y-3">
              <div>
                <h3 className="font-serif text-sm font-bold leading-none tracking-tight text-[oklch(0.21_0.015_55)]">
                  Select
                </h3>
                <p className="mt-1 break-all font-mono text-xs leading-4 text-[oklch(0.50_0.02_55)]">
                  <code className="break-all font-mono text-xs">POST /quantization/select {'{'}orgId, versionId, method{'}'}</code> — no derived version, realtime
                </p>
              </div>
              <div>
                <Label>method</Label>
                <Select value={selectMethod} onChange={(e) => setSelectMethod(e.target.value as never)}>
                  <option value="bitsandbytes_4bit">bitsandbytes_4bit — runtime 4bit</option>
                  <option value="fp8">fp8 — runtime 8bit</option>
                </Select>
                <span className="block font-mono text-xs leading-4 text-[oklch(0.50_0.02_55)]">no derived version — quantizes on load, needs H100/A100</span>
              </div>
              <div className="font-mono text-xs text-[oklch(0.50_0.02_55)] break-all">
                versionId <span className="text-[oklch(0.21_0.015_55)]">{versionId || '—'}</span>
                {modelId ? <span className="ml-2 text-[oklch(0.62_0.07_145)]">via {modelId.slice(0, 8)}…</span> : null}
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  setErr(null)
                  void sel.mutateAsync().catch(() => {})
                }}
                disabled={!versionId.trim() || sel.isPending}
                className="w-full"
              >
                {sel.isPending ? 'Selecting…' : 'Select realtime quant'}
              </Button>
              <p className="text-xs leading-4 text-[oklch(0.50_0.02_55)]">
                Marks the version for bitsandbytes / fp8 at load time. No lineage — same
                <span className="font-mono text-xs"> versionId</span> is deployed.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Result */}
      {(result != null || err) && (
        <Card>
          <CardHeader>
            <CardTitle>Result</CardTitle>
            <CardDescription>
              {derived ? 'Derived version created — lineage quantize' : 'Raw response · check error envelope'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {err && (
              <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700 break-all font-mono text-xs">
                {err}
              </div>
            )}
            {result != null && (
              <>
                <pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs leading-5 text-zinc-100 font-mono">
                  {JSON.stringify(result, null, 2)}
                </pre>
                {derived && (
                  <div className="rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 space-y-1">
                    <div className="font-mono text-xs text-[oklch(0.21_0.015_55)]">
                      derived version{' '}
                      <span className="font-mono text-xs font-bold text-[oklch(0.58_0.14_35)] break-all">{derived.id}</span>
                    </div>
                    <div className="font-mono text-xs text-[oklch(0.50_0.02_55)] break-all">
                      model {derived.modelId} · lineage {derived.lineageType} · parent {derived.parentVersionId ?? '—'}
                    </div>
                    <Link
                      to={`/models/${derived.modelId}`}
                      className="inline-flex items-center rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 py-1.5 text-xs font-medium text-[oklch(0.21_0.015_55)] hover:bg-[oklch(0.98_0.012_75)]"
                    >
                      View model → versions
                    </Link>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
