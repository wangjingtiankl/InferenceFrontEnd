import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import type { Deployment, DeploymentPlan, GpuType, Model, ModelVersion } from '@/types/api'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

const POLLING_STATES: Record<string, true> = { creating: true, provisioning: true, loading: true, cold_starting: true, scaling_down: true }

function safeSlice(v: unknown): string {
  return String(v ?? '').slice(0, 8)
}
function safeDate(v: unknown): string {
  if (v == null || v === '') return '—'
  try {
    const d = new Date(String(v))
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString()
  } catch {
    return String(v ?? '—')
  }
}
function elapsedSince(v: unknown): string {
  if (v == null || v === '') return ''
  try {
    const d = new Date(String(v))
    const t = d.getTime()
    if (Number.isNaN(t)) return ''
    const diffSec = Math.max(0, Math.floor((Date.now() - t) / 1000))
    if (diffSec < 60) return `${diffSec}s`
    const m = Math.floor(diffSec / 60)
    const s = diffSec % 60
    return `${m}m ${String(s).padStart(2, '0')}s`
  } catch {
    return ''
  }
}
function pickArray(raw: unknown, key: string): unknown[] {
  if (raw == null) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw !== 'object') return []
  const r = raw as Record<string, unknown>
  if (Array.isArray(r[key])) return r[key] as unknown[]
  if ('data' in r) {
    const d = r.data
    if (Array.isArray(d)) return d as unknown[]
    if (d && typeof d === 'object') {
      const dr = d as Record<string, unknown>
      if (Array.isArray(dr[key])) return dr[key] as unknown[]
      if (Array.isArray(dr.data)) return dr.data as unknown[]
      if (dr.data && typeof dr.data === 'object') {
        const inner = dr.data as Record<string, unknown>
        if (Array.isArray(inner[key])) return inner[key] as unknown[]
        if (Array.isArray(inner.data)) return inner.data as unknown[]
      }
    }
  }
  return []
}
function extractDeployments(raw: unknown): Deployment[] {
  return pickArray(raw, 'deployments') as Deployment[]
}
function extractGpus(raw: unknown): GpuType[] {
  return pickArray(raw, 'gpus') as GpuType[]
}
function extractModels(raw: unknown): Model[] {
  return pickArray(raw, 'models') as Model[]
}
function extractVersions(raw: unknown): ModelVersion[] {
  return pickArray(raw, 'versions') as ModelVersion[]
}

export function Deployments() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [searchParams] = useSearchParams()

  const [modelId, setModelId] = useState(() => searchParams.get('modelId') ?? '')
  const [versionId, setVersionId] = useState(() => searchParams.get('versionId') ?? '')
  const [gpuType, setGpuType] = useState('')
  const [gpuCount, setGpuCount] = useState(1)
  const [name, setName] = useState('')
  const [idleTimeout, setIdleTimeout] = useState(300)
  const [plan, setPlan] = useState<DeploymentPlan | null>(null)
  const [planErr, setPlanErr] = useState<string | null>(null)
  const [deployErr, setDeployErr] = useState<string | null>(null)

  useEffect(() => {
    const qm = searchParams.get('modelId')
    const qv = searchParams.get('versionId')
    if (qm) setModelId(qm)
    if (qv) setVersionId(qv)
  }, [searchParams])

  const list = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: () => apiFetch<{ deployments: Deployment[] }>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    refetchInterval: (q) => {
      const deps = extractDeployments(q.state.data as unknown)
      const polling = deps.some((d) => POLLING_STATES[String((d as unknown as Record<string, unknown>).state ?? '')])
      return polling ? DEPLOYMENT_POLL_MS : false
    },
  })

  const catalogQ = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: () => apiFetch<{ gpus: GpuType[] }>('/gpu/catalog', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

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

  const gpus: GpuType[] = extractGpus(catalogQ.data as unknown)
  const effectiveGpuType = gpuType || gpus[0]?.id || ''
  const deployments = extractDeployments(list.data as unknown)
  const count = deployments.length
  const models = extractModels(modelsQ.data as unknown)
  const versions = extractVersions(versionsQ.data as unknown)
  const availableVersions = versions.filter((v) => v.lifecycleState === 'available' || !v.lifecycleState)

  useEffect(() => {
    if (versionId && versions.length > 0 && !versions.some((v) => v.id === versionId)) {
      // keep versionId if user typed manually, but highlight mismatch via UI hint
    }
  }, [versionId, versions])

  async function handlePlan() {
    if (!activeOrgId) { setPlanErr('Select org first'); return }
    if (!modelId.trim() || !versionId.trim()) { setPlanErr('Need modelId + versionId'); return }
    setPlanErr(null)
    try {
      const raw = await apiFetch<DeploymentPlan | { plan: DeploymentPlan } | { deploymentPlan: DeploymentPlan }>('/sizing/plan', {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({ modelId: modelId.trim(), versionId: versionId.trim(), orgId: activeOrgId }),
      })
      const r = raw as unknown as Record<string, unknown>
      const planObj = (r.plan as DeploymentPlan) ?? (r.deploymentPlan as DeploymentPlan) ?? (raw as DeploymentPlan)
      setPlan(planObj)
      if (planObj?.gpuType) setGpuType(planObj.gpuType)
      if (planObj?.gpuCount) setGpuCount(planObj.gpuCount)
    } catch (e) {
      if (e instanceof ApiError) setPlanErr(`${e.code}: ${e.message}`)
      else if (e instanceof Error) setPlanErr(e.message)
      else setPlanErr('Plan failed')
    }
  }

  const create = useMutation({
    mutationFn: () => {
      if (!activeOrgId) throw new Error('Select org')
      if (!modelId.trim() || !versionId.trim()) throw new Error('Need modelId + versionId')
      const resolvedGpuType = plan?.gpuType || effectiveGpuType
      const resolvedGpuCount = plan?.gpuCount || gpuCount
      if (!resolvedGpuType) throw new Error('Need gpuType')
      return apiFetch<{ deployment: Deployment }>('/deployments', {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({
          modelId: modelId.trim(),
          versionId: versionId.trim(),
          gpuType: resolvedGpuType,
          gpuCount: resolvedGpuCount,
          name: name.trim() || `dep-${Date.now()}`,
          idleTimeoutSeconds: idleTimeout,
          orgId: activeOrgId,
        }),
      })
    },
    onSuccess: () => {
      setDeployErr(null)
      void qc.invalidateQueries({ queryKey: ['deployments', activeOrgId] })
    },
    onError: (e: unknown) => {
      if (e instanceof ApiError) setDeployErr(`${e.code}: ${e.message}`)
      else if (e instanceof Error) setDeployErr(e.message)
      else setDeployErr('Deploy failed')
    },
  })

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">部署 Deployments</h1>
          <Badge variant="outline" className="shrink-0 font-mono text-xs">0 deployments</Badge>
        </div>
        <Card className="border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-[oklch(0.21_0.015_55)]">No organization selected</p>
            <p className="mt-1 text-xs text-[oklch(0.50_0.02_55)]">Select an organization to manage deployments.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header: serif Display '部署 Deployments' Badge count */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">部署 Deployments</h1>
        <Badge variant="outline" className="shrink-0 font-mono text-xs">{count} deployments</Badge>
      </div>

      <div className="flex items-center gap-2 font-mono text-xs text-[oklch(0.50_0.02_55)]" aria-hidden="true">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] text-xs font-semibold">1</span>
        <span>Sizing</span>
        <span className="text-[oklch(0.92_0.01_75)]" aria-hidden="true">→</span>
        <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${plan ? 'border-[oklch(0.58_0.14_35)] bg-[oklch(0.58_0.14_35)] text-white' : 'border-[oklch(0.92_0.01_75)] bg-white'} text-xs font-semibold`}>2</span>
        <span className={plan ? 'text-[oklch(0.21_0.015_55)] font-medium' : ''}>Deploy</span>
        <span className="text-[oklch(0.92_0.01_75)]" aria-hidden="true">→</span>
        <span>Observe</span>
      </div>

      {/* Card Sizing Plan */}
      <Card>
        <CardHeader>
          <CardTitle>1 <span aria-hidden="true">·</span> Sizing Plan</CardTitle>
          <CardDescription>
            Preview resource requirements and cost before deploying.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="dep-modelId">modelId</Label>
              <div className="flex gap-2">
                <Input id="dep-modelId" value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); }} placeholder="select or paste" className="flex-1 font-mono text-xs" />
                <Select value={modelId} onChange={(e) => { setModelId(e.target.value); setVersionId(''); setPlan(null); }} className="w-36 shrink-0 font-mono text-xs" aria-label="Select model">
                  <option value="">{modelsQ.isLoading ? 'Loading…' : '— select —'}</option>
                  {models.map((m) => {
                    const mr = m as unknown as Record<string, unknown>
                    return <option key={String(mr.id ?? mr.name ?? '')} value={String(mr.id ?? '')}>{String(mr.name ?? String(mr.id ?? '—'))} · {safeSlice(mr.id)}</option>
                  })}
                </Select>
              </div>
              <span className="block text-xs leading-none text-[oklch(0.50_0.02_55)]">Required</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-versionId">Version</Label>
              <div className="flex gap-2">
                <Input id="dep-versionId" value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder="available version" className="flex-1 font-mono text-xs" disabled={!modelId} />
                <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label="Select version">
                  <option value="">{!modelId ? '— pick model first —' : versionsQ.isLoading ? 'Loading…' : availableVersions.length ? '— available —' : 'No available versions'}</option>
                  {availableVersions.map((v) => {
                    const vr = v as unknown as Record<string, unknown>
                    return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{safeSlice(vr.id)} · {String(vr.lifecycleState ?? '—')}</option>
                  })}
                  {versions.filter((v) => String((v as unknown as Record<string, unknown>).lifecycleState) !== 'available' && (v as unknown as Record<string, unknown>).lifecycleState).length > 0 ? (
                    <optgroup label="other states">
                      {versions.filter((v) => String((v as unknown as Record<string, unknown>).lifecycleState) !== 'available').map((v) => {
                        const vr = v as unknown as Record<string, unknown>
                        return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{safeSlice(vr.id)} · {String(vr.lifecycleState ?? '—')}</option>
                      })}
                    </optgroup>
                  ) : null}
                </Select>
              </div>
              <span className="block text-xs leading-none text-[oklch(0.50_0.02_55)]">Required <span aria-hidden="true">·</span> Available versions only</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sizing-gpuType">GPU Type</Label>
              <Select id="sizing-gpuType" value={effectiveGpuType} onChange={(e) => setGpuType(e.target.value)}>
                {gpus.length === 0 ? <option value="">{catalogQ.isLoading ? 'Loading catalog…' : 'No GPU catalog'}</option> : null}
                {gpus.map((g) => {
                  const gr = g as unknown as Record<string, unknown>
                  return <option key={String(gr.id ?? '')} value={String(gr.id ?? '')}>{String(gr.id ?? '—')} · {String(gr.vramMb ?? '—')}MB ¥{String(gr.pricePerSecondCny ?? '?')}/s</option>
                })}
              </Select>
              <span className="block text-xs leading-none text-[oklch(0.50_0.02_55)]">Available GPU types</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sizing-gpuCount">GPU Count</Label>
              <Select id="sizing-gpuCount" value={String(gpuCount)} onChange={(e) => setGpuCount(Number(e.target.value))}>
                {[1, 2, 4, 8].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </Select>
              <span className="block text-xs leading-none text-[oklch(0.50_0.02_55)]">Select count</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="default"
              onClick={handlePlan}
              disabled={!modelId.trim() || !versionId.trim()}
              className="bg-[oklch(0.58_0.14_35)] text-white hover:bg-[oklch(0.52_0.14_35)] shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]"
            >
              Preview resources
            </Button>
            <Button size="sm" variant="outline" onClick={() => catalogQ.refetch()}>Refresh</Button>
            {!plan ? <span className="inline-flex items-center text-xs text-[oklch(0.50_0.02_55)]">Preview resources before deploying</span> : null}
          </div>

          {plan && (
            <div className="space-y-2 rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[oklch(0.21_0.015_55)]">
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.62_0.07_145)] animate-pulse" />{plan.gpuType}×{plan.gpuCount}</span>
                <span className="text-[oklch(0.50_0.02_55)]">tp:{plan.tensorParallelSize}</span>
                <span className="text-[oklch(0.50_0.02_55)]">pp:{plan.pipelineParallelSize}</span>
                <span className="text-[oklch(0.50_0.02_55)]" aria-hidden="true">·</span>
                <span>¥{plan.costPreview?.pricePerSecondCny ?? '?'} /s</span>
                {plan.costPreview?.pricePerHourCny != null && (
                  <span className="text-[oklch(0.50_0.02_55)]">¥{plan.costPreview.pricePerHourCny}/h</span>
                )}
                <span className="rounded-full bg-[oklch(0.62_0.07_145)] px-2 py-0.5 font-mono text-xs font-semibold text-white">validated</span>
              </div>
              {plan.vramBreakdown != null && (
                <pre className="overflow-auto rounded bg-zinc-900 p-3 font-mono text-xs leading-relaxed text-zinc-100">
                  {JSON.stringify(plan.vramBreakdown, null, 2)}
                </pre>
              )}
              <div className="text-xs leading-5 text-[oklch(0.50_0.02_55)]">Deployment will use the planned resources. Ensure VRAM meets requirements.</div>
            </div>
          )}

          {!plan && modelId.trim() && versionId.trim() && effectiveGpuType ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-[oklch(0.92_0.01_75)] pt-3">
              <span className="text-xs text-[oklch(0.50_0.02_55)]">Advanced</span>
              <Button size="sm" variant="outline" onClick={() => create.mutate()} disabled={create.isPending} className="font-mono text-xs">
                Skip preview — deploy directly
              </Button>
              <span className="text-xs text-[oklch(0.50_0.02_55)] max-w-[50ch]">Validates server-side; may fail with INSUFFICIENT_VRAM. Use sizing/validate-override if needed.</span>
            </div>
          ) : null}

          {planErr && <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{planErr}</div>}
          {catalogQ.isError && (
            <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {catalogQ.error instanceof Error ? catalogQ.error.message : 'Failed to load GPU catalog'}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card Deploy */}
      <Card className={!plan ? 'opacity-80' : undefined}>
        <CardHeader>
          <CardTitle>2 <span aria-hidden="true">·</span> Deploy</CardTitle>
          <CardDescription>
            Configure and launch your deployment — uses validated plan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="dep-name">Deployment name</Label>
              <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="my-deployment" />
              <span className="block text-xs leading-none text-[oklch(0.50_0.02_55)]">Used as model name for inference</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-idle">Idle timeout (seconds)</Label>
              <Input id="dep-idle" type="number" min={60} max={3600} value={String(idleTimeout)} onChange={(e) => setIdleTimeout(Number(e.target.value) || 300)} />
              <span className="block text-xs leading-4 text-[oklch(0.50_0.02_55)]">Auto-scales to zero after idle timeout</span>
            </div>
            <div className="space-y-1.5">
              <Label>Planned resources</Label>
              <div className="flex items-center gap-2 rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-2.5 font-mono text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.62_0.07_145)] animate-pulse" />
                  {plan ? `${plan.gpuType}×${plan.gpuCount} · TP:${plan.tensorParallelSize} PP:${plan.pipelineParallelSize} · ¥${plan.costPreview?.pricePerSecondCny}/s` : `${effectiveGpuType || '—'}×${gpuCount} · Manual`}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto h-6 px-2 font-mono text-xs"
                  onClick={() => {
                    document.getElementById('sizing-gpuType')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                    document.getElementById('sizing-gpuType')?.focus()
                  }}
                >
                  Edit
                </Button>
              </div>
              <span className="block text-xs leading-none text-[oklch(0.50_0.02_55)]">{plan ? `Planned: ${plan.gpuType}×${plan.gpuCount}` : 'Preview required'}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={plan ? 'default' : 'outline'}
              onClick={() => create.mutate()}
              disabled={create.isPending || !modelId.trim() || !versionId.trim() || !effectiveGpuType || !plan}
              title={!plan ? 'Preview resources first — validated plan required' : undefined}
              aria-describedby={!plan ? 'deploy-help' : undefined}
              className={plan ? 'bg-[oklch(0.58_0.14_35)] text-white hover:bg-[oklch(0.52_0.14_35)] shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]' : undefined}
            >
              {create.isPending ? 'Deploying…' : plan ? 'Deploy' : 'Deploy — needs preview'}
            </Button>
            {!plan ? <span id="deploy-help" className="sr-only">Validated sizing plan required before deploy</span> : null}
            <Button size="sm" variant="ghost" onClick={() => list.refetch()}>Refresh</Button>
          </div>

          {deployErr && <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{deployErr}</div>}
          {create.isSuccess && <div role="status" aria-live="polite" className="rounded border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">Deployed — status will update automatically</div>}
        </CardContent>
      </Card>

      {/* List */}
      <Card>
        <CardHeader>
          <CardTitle>Deployments</CardTitle>
          <CardDescription>
            Your deployments — status updates automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <div className="py-6 text-center text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
          ) : list.isError ? (
            <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {list.error instanceof Error ? list.error.message : 'Failed to load deployments'}
            </div>
          ) : deployments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-8 text-center">
              <p className="font-serif text-sm font-bold text-[oklch(0.21_0.015_55)]">No deployments yet</p>
              <p className="mx-auto mt-1 max-w-[60ch] text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">
                Preview resources above, then deploy — requires a validated model version.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {deployments.map((d) => {
                const dr = d as unknown as Record<string, unknown>
                const dState = String(dr.state ?? 'unknown')
                const isPolling = !!POLLING_STATES[dState]
                const elapsed = isPolling ? elapsedSince(dr.createdAt) : ''
                return (
                <div
                  key={String(dr.id ?? dr.name ?? '')}
                  className="flex items-center justify-between gap-4 rounded border border-[oklch(0.92_0.01_75)] p-4 transition-colors hover:bg-[oklch(0.98_0.012_75)]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-mono text-sm font-medium text-[oklch(0.21_0.015_55)]">{String(dr.name ?? String(dr.id ?? '—'))}</span>
                      <span aria-live="polite" className="inline-flex items-center gap-2">
                        <Badge variant={stateBadge(dState) as never}>{dState}</Badge>
                        {isPolling ? (
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-[oklch(0.62_0.07_145)]">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[oklch(0.62_0.07_145)]" />
                            polling
                          </span>
                        ) : null}
                      </span>
                      <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">{String(dr.gpuType ?? '—')}×{String(dr.gpuCount ?? '—')}</span>
                    </div>
                    <div className="truncate font-mono text-xs text-[oklch(0.50_0.02_55)]">
                      {String(dr.id ?? '—')} · v:{safeSlice(dr.versionId)} · {safeDate(dr.createdAt)} · idle {String(dr.idleTimeoutSeconds ?? '—')}s{isPolling && elapsed ? ` · ${elapsed} elapsed` : ''}
                    </div>
                    {dr.endpointUrl && (dState === 'ready' || dState === 'idle') ? (
                      <div className="truncate font-mono text-xs text-[oklch(0.50_0.02_55)]">{String(dr.endpointUrl)}</div>
                    ) : dr.endpointUrl ? (
                      <div className="truncate font-mono text-xs text-[oklch(0.50_0.02_55)] opacity-70">{String(dr.endpointUrl)}</div>
                    ) : null}
                  </div>
                  <Link to={`/deployments/${String(dr.id ?? '')}`} className="shrink-0">
                    <Button variant="outline" size="sm">View</Button>
                  </Link>
                </div>
              )})}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
