import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import type { Deployment, DeploymentPlan, GpuType } from '@/types/api'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

const POLLING_STATES: Record<string, true> = { creating: true, provisioning: true, loading: true, cold_starting: true, scaling_down: true }

function extractDeployments(raw: unknown): Deployment[] {
  if (!raw || typeof raw !== 'object') return []
  if (Array.isArray(raw)) return raw as Deployment[]
  const r = raw as Record<string, unknown>
  if ('deployments' in r && Array.isArray(r.deployments)) return r.deployments as Deployment[]
  if ('data' in r) {
    const d = r.data
    if (d && typeof d === 'object' && !Array.isArray(d) && 'deployments' in (d as Record<string, unknown>)) {
      const nested = (d as Record<string, unknown>).deployments
      if (Array.isArray(nested)) return nested as Deployment[]
    }
    if (Array.isArray(d)) return d as Deployment[]
  }
  if ('success' in r && 'data' in r) {
    const inner = r.data
    if (inner && typeof inner === 'object' && !Array.isArray(inner) && 'deployments' in (inner as Record<string, unknown>)) {
      const v = (inner as Record<string, unknown>).deployments
      if (Array.isArray(v)) return v as Deployment[]
    }
  }
  return []
}

function extractGpus(raw: unknown): GpuType[] {
  if (!raw || typeof raw !== 'object') return []
  if (Array.isArray(raw)) return raw as GpuType[]
  const r = raw as Record<string, unknown>
  if ('gpus' in r && Array.isArray(r.gpus)) return r.gpus as GpuType[]
  if ('data' in r) {
    const d = r.data
    if (d && typeof d === 'object' && !Array.isArray(d) && 'gpus' in (d as Record<string, unknown>)) {
      const nested = (d as Record<string, unknown>).gpus
      if (Array.isArray(nested)) return nested as GpuType[]
    }
    if (Array.isArray(d)) return d as GpuType[]
  }
  if ('success' in r && 'data' in r) {
    const inner = r.data
    if (inner && typeof inner === 'object' && !Array.isArray(inner) && 'gpus' in (inner as Record<string, unknown>)) {
      const v = (inner as Record<string, unknown>).gpus
      if (Array.isArray(v)) return v as GpuType[]
    }
  }
  return []
}

export function Deployments() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()

  const [modelId, setModelId] = useState('')
  const [versionId, setVersionId] = useState('')
  const [gpuType, setGpuType] = useState('')
  const [gpuCount, setGpuCount] = useState(1)
  const [name, setName] = useState('')
  const [idleTimeout, setIdleTimeout] = useState(300)
  const [plan, setPlan] = useState<DeploymentPlan | null>(null)
  const [planErr, setPlanErr] = useState<string | null>(null)
  const [deployErr, setDeployErr] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: () => apiFetch<{ deployments: Deployment[] }>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    refetchInterval: (q) => {
      const deps = extractDeployments(q.state.data as unknown)
      const polling = deps.some((d) => POLLING_STATES[d.state])
      return polling ? DEPLOYMENT_POLL_MS : false
    },
  })

  const catalogQ = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: () => apiFetch<{ gpus: GpuType[] }>('/gpu/catalog', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const gpus: GpuType[] = extractGpus(catalogQ.data as unknown)
  const effectiveGpuType = gpuType || gpus[0]?.id || ''
  const deployments = extractDeployments(list.data as unknown)
  const count = deployments.length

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
            <p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">Select an org to plan and deploy — every request is scoped by ?orgId=</p>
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

      {/* Card Sizing Plan */}
      <Card>
        <CardHeader>
          <CardTitle>Sizing Plan</CardTitle>
          <CardDescription>
            <span className="font-mono text-xs">POST /sizing/plan {'{'}modelId, versionId, orgId{'}'}</span>
            <span className="mx-1">→</span>previews <span className="font-mono text-xs">gpuType×count tp pp costPreview pricePerSecondCny</span> + vramBreakdown
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="dep-modelId">modelId</Label>
              <Input id="dep-modelId" value={modelId} onChange={(e) => setModelId(e.target.value)} placeholder="from Models → Open" className="font-mono text-xs" />
              <span className="block font-mono text-[10px] leading-none text-[oklch(0.50_0.02_55)]">required · ULID · path param</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-versionId">versionId</Label>
              <Input id="dep-versionId" value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder="available version" className="font-mono text-xs" />
              <span className="block font-mono text-[10px] leading-none text-[oklch(0.50_0.02_55)]">required · must be available</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-gpuType">gpuType</Label>
              <Select id="dep-gpuType" value={effectiveGpuType} onChange={(e) => setGpuType(e.target.value)}>
                {gpus.length === 0 ? <option value="">{catalogQ.isLoading ? 'Loading catalog…' : 'No GPU catalog'}</option> : null}
                {gpus.map((g) => (
                  <option key={g.id} value={g.id}>{g.id} · {g.vramMb}MB ¥{g.pricePerSecondCny}/s</option>
                ))}
              </Select>
              <span className="block font-mono text-[10px] leading-none text-[oklch(0.50_0.02_55)]">GET /gpu/catalog?orgId=</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-gpuCount">gpuCount</Label>
              <Select id="dep-gpuCount" value={String(gpuCount)} onChange={(e) => setGpuCount(Number(e.target.value))}>
                {[1, 2, 4, 8].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </Select>
              <span className="block font-mono text-[10px] leading-none text-[oklch(0.50_0.02_55)]">1 · 2 · 4 · 8 · plan may override</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={handlePlan} disabled={!modelId.trim() || !versionId.trim()}>
              Plan sizing
            </Button>
            <Button size="sm" variant="ghost" onClick={() => catalogQ.refetch()}>Refresh catalog</Button>
          </div>

          {plan && (
            <div className="space-y-2 rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] p-4">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[oklch(0.21_0.015_55)]">
                <span className="font-semibold">{plan.gpuType}×{plan.gpuCount}</span>
                <span className="text-[oklch(0.50_0.02_55)]">tp:{plan.tensorParallelSize}</span>
                <span className="text-[oklch(0.50_0.02_55)]">pp:{plan.pipelineParallelSize}</span>
                <span className="text-[oklch(0.50_0.02_55)]">·</span>
                <span>¥{plan.costPreview?.pricePerSecondCny ?? '?'} /s</span>
                {plan.costPreview?.pricePerHourCny != null && (
                  <span className="text-[oklch(0.50_0.02_55)]">¥{plan.costPreview.pricePerHourCny}/h</span>
                )}
              </div>
              {plan.vramBreakdown != null && (
                <pre className="overflow-auto rounded bg-zinc-900 p-3 font-mono text-[11px] leading-relaxed text-zinc-100">
                  {JSON.stringify(plan.vramBreakdown, null, 2)}
                </pre>
              )}
              <div className="font-mono text-[10px] text-[oklch(0.50_0.02_55)]">plan → Deploy uses {plan.gpuType}×{plan.gpuCount} unless overridden</div>
            </div>
          )}

          {planErr && <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{planErr}</div>}
          {catalogQ.isError && (
            <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {catalogQ.error instanceof Error ? catalogQ.error.message : 'Failed to load GPU catalog'}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card Deploy */}
      <Card>
        <CardHeader>
          <CardTitle>Deploy</CardTitle>
          <CardDescription>
            <span className="font-mono text-xs">POST /deployments {'{'}modelId, versionId, gpuType, gpuCount, name, orgId{'}'}</span>
            <span className="mx-1">→</span>uses plan or manual gpu inputs <span className="font-mono text-xs">idleTimeout 300s</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="dep-name">name</Label>
              <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="my-deployment (routes as model field)" />
              <span className="block font-mono text-[10px] leading-none text-[oklch(0.50_0.02_55)]">used as model in POST /v1/chat/completions</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-idle">idleTimeout (s)</Label>
              <Input id="dep-idle" type="number" min={60} max={3600} value={String(idleTimeout)} onChange={(e) => setIdleTimeout(Number(e.target.value) || 300)} />
              <span className="block font-mono text-[10px] leading-none text-[oklch(0.50_0.02_55)]">ready → idle 300s → scaling_down 30s → scaled_to_zero</span>
            </div>
            <div className="space-y-1.5">
              <Label>gpu (from plan or override)</Label>
              <div className="flex gap-2">
                <Select value={effectiveGpuType} onChange={(e) => setGpuType(e.target.value)} className="flex-1">
                  {gpus.length === 0 ? <option value="">—</option> : null}
                  {gpus.map((g) => (
                    <option key={g.id} value={g.id}>{g.id}</option>
                  ))}
                </Select>
                <Select value={String(gpuCount)} onChange={(e) => setGpuCount(Number(e.target.value))} className="w-20">
                  {[1, 2, 4, 8].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </Select>
              </div>
              <span className="block font-mono text-[10px] leading-none text-[oklch(0.50_0.02_55)]">{plan ? `plan: ${plan.gpuType}×${plan.gpuCount}` : 'manual — validate-override will reject if vram too small'}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => create.mutate()}
              disabled={create.isPending || !modelId.trim() || !versionId.trim() || !effectiveGpuType}
            >
              {create.isPending ? 'Deploying…' : 'Deploy'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => list.refetch()}>Refresh</Button>
          </div>

          {deployErr && <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{deployErr}</div>}
          {create.isSuccess && <div className="rounded border border-emerald-200 bg-emerald-50 p-3 font-mono text-xs text-emerald-800">Deployed — polling creating→provisioning→loading→ready every {DEPLOYMENT_POLL_MS}ms</div>}
        </CardContent>
      </Card>

      {/* List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Deployments
            <span className="font-mono text-xs font-normal text-[oklch(0.50_0.02_55)]">?orgId={activeOrgId.slice(0, 8)}…</span>
          </CardTitle>
          <CardDescription>
            Org-scoped — <span className="font-mono text-xs">GET /deployments?orgId=</span> polling <span className="font-mono text-xs">creating provisioning loading cold_starting scaling_down</span> every 3s · 9-state via stateBadge
          </CardDescription>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <div className="py-6 text-center text-sm text-[oklch(0.50_0.02_55)]">Loading…</div>
          ) : list.isError ? (
            (() => {
              const e = list.error as unknown
              if (e instanceof ApiError && e.status === 404) {
                return (
                  <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    Not found — cross-org 404 ({e.code}: {e.message}). This deployment belongs to another org or orgId is wrong.
                  </div>
                )
              }
              return (
                <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {e instanceof Error ? e.message : 'Failed to load deployments'}
                </div>
              )
            })()
          ) : deployments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-8 text-center">
              <p className="font-serif text-sm font-bold text-[oklch(0.21_0.015_55)]">No deployments</p>
              <p className="mx-auto mt-1 max-w-[60ch] font-mono text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">
                Plan sizing above, then Deploy — needs an <span className="font-mono">available</span> version. Cross-org requests return <span className="font-mono">404 MODEL_NOT_FOUND</span>.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {deployments.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-4 rounded border border-[oklch(0.92_0.01_75)] p-4 transition-colors hover:bg-[oklch(0.98_0.012_75)]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-mono text-sm font-medium text-[oklch(0.21_0.015_55)]">{d.name}</span>
                      <Badge variant={stateBadge(d.state) as never}>{d.state}</Badge>
                      <span className="font-mono text-xs text-[oklch(0.50_0.02_55)]">{d.gpuType}×{d.gpuCount}</span>
                    </div>
                    <div className="truncate font-mono text-[10px] text-[oklch(0.50_0.02_55)]">
                      {d.id} · v:{d.versionId.slice(0, 8)} · {new Date(d.createdAt).toLocaleString()} · idle {d.idleTimeoutSeconds}s
                    </div>
                    {d.endpointUrl && (d.state === 'ready' || d.state === 'idle') ? (
                      <div className="truncate font-mono text-[10px] text-[oklch(0.50_0.02_55)]">{d.endpointUrl}</div>
                    ) : d.endpointUrl ? (
                      <div className="truncate font-mono text-[10px] text-[oklch(0.50_0.02_55)] opacity-70">{d.endpointUrl}</div>
                    ) : null}
                  </div>
                  <Link to={`/deployments/${d.id}`} className="shrink-0">
                    <Button variant="outline" size="sm">View</Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
