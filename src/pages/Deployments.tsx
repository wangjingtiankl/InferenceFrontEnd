import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { useToast } from '@/components/ui/toast'
import { ListRow, ListSkeleton, ListEmpty, ListError } from '@/components/ui/list-row'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import type { Deployment, DeploymentPlan, GpuType, Model, ModelVersion } from '@/types/api'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

const POLLING_STATES: Record<string, true> = { creating: true, provisioning: true, loading: true, cold_starting: true, scaling_down: true }
const MAIN_FLOW = ['creating', 'provisioning', 'loading', 'ready'] as const
const IDLE_BRANCH = ['idle', 'scaling_down', 'scaled_to_zero'] as const
const AUX_STATES = ['cold_starting', 'failed'] as const

const STATE_DESCRIPTIONS: Record<string, string> = {
  creating: 'initializing deployment record',
  provisioning: 'acquiring GPU pool',
  loading: 'runtime loading',
  ready: 'serving — inference live',
  idle: 'idle — awaiting traffic',
  scaling_down: 'draining 30s',
  scaled_to_zero: 'autoscaled to zero — cold start on next request',
  cold_starting: 'warming — re-provisioning',
  failed: 'terminal — create replacement',
}

function shortId(value: unknown, len = 8): string {
  if (value == null) return '—'
  const s = String(value)
  return s.length <= len ? s : s.slice(0, len)
}

export function Deployments() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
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
  const [planLoading, setPlanLoading] = useState(false)

  useEffect(() => {
    const qm = searchParams.get('modelId')
    const qv = searchParams.get('versionId')
    if (qm) setModelId(qm)
    if (qv) setVersionId(qv)
  }, [searchParams])

  const list = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: (): Promise<Deployment[]> => apiFetch<Deployment[]>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    refetchInterval: (q) => {
      const deps = (q.state.data ?? []) as Deployment[]
      const polling = deps.some((d) => POLLING_STATES[d.state])
      return polling ? DEPLOYMENT_POLL_MS : false
    },
  })

  const catalogQ = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: (): Promise<GpuType[]> => apiFetch<GpuType[]>('/gpu/catalog', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const modelsQ = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: (): Promise<Model[]> => apiFetch<Model[]>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const versionsQ = useQuery({
    queryKey: ['model-versions', modelId, activeOrgId],
    queryFn: (): Promise<ModelVersion[]> => apiFetch<ModelVersion[]>(`/models/${modelId}/versions`, { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && !!modelId,
  })

  const gpus: GpuType[] = catalogQ.data ?? []
  const effectiveGpuType = gpuType || gpus[0]?.id || ''
  const deployments: Deployment[] = list.data ?? []
  const count = deployments.length
  const models: Model[] = modelsQ.data ?? []
  const versions: ModelVersion[] = versionsQ.data ?? []
  const availableVersions = versions.filter((v) => v.lifecycleState === 'available' || !v.lifecycleState)
  const isPolling = deployments.some((d) => POLLING_STATES[d.state])

  async function handlePlan() {
    if (!activeOrgId) { setPlanErr('Select org first'); return }
    if (!modelId.trim() || !versionId.trim()) { setPlanErr('Need modelId + versionId'); return }
    setPlanErr(null)
    setPlanLoading(true)
    try {
      const planObj = await apiFetch<DeploymentPlan>('/sizing/plan', {
        method: 'POST',
        orgId: activeOrgId,
        body: JSON.stringify({ modelId: modelId.trim(), versionId: versionId.trim(), orgId: activeOrgId }),
      })
      setPlan(planObj)
      if (planObj?.gpuType) setGpuType(planObj.gpuType)
      if (planObj?.gpuCount) setGpuCount(planObj.gpuCount)
      toast({ variant: 'success', title: 'Sizing plan ready', description: `${planObj.gpuType}×${planObj.gpuCount}` })
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Plan failed'
      setPlanErr(msg)
      toast({ variant: 'error', title: 'Sizing failed', description: msg })
    } finally {
      setPlanLoading(false)
    }
  }

  const create = useMutation({
    mutationFn: () => {
      if (!activeOrgId) throw new Error('Select org')
      if (!modelId.trim() || !versionId.trim()) throw new Error('Need modelId + versionId')
      const resolvedGpuType = plan?.gpuType || effectiveGpuType
      const resolvedGpuCount = plan?.gpuCount || gpuCount
      if (!resolvedGpuType) throw new Error('Need gpuType')
      return apiFetch<Deployment>('/deployments', {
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
      toast({ variant: 'success', title: 'Deployment created', description: 'Provisioning — status updates automatically.' })
    },
    onError: (e: unknown) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Deploy failed'
      setDeployErr(msg)
      toast({ variant: 'error', title: 'Deploy failed', description: msg })
    },
  })

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-serif text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-[#FAFAFA] text-balance">部署 Deployments</h1>
          <Badge variant="outline" className="shrink-0 font-mono text-xs">0 deployments</Badge>
        </div>
        <Card className="border border-dashed border-[#222225] bg-[#000] shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-[#FAFAFA]">No organization selected</p>
            <p className="mt-1 text-xs text-[#A1A1AA]">Select an organization to manage deployments.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-[#FAFAFA] text-balance">部署 Deployments</h1>
        <Badge variant="outline" className="shrink-0 font-mono text-xs">{count} deployments</Badge>
      </div>

      <div className="flex items-center gap-2 font-mono text-xs text-[#A1A1AA]" aria-hidden="true">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#222225] bg-[#0a0a0a] text-xs font-semibold">1</span>
        <span>Sizing</span>
        <span className="text-[#A1A1AA]" aria-hidden="true">→</span>
        <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${plan ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#111113]'} text-xs font-semibold`}>2</span>
        <span className={plan ? 'text-[#FAFAFA] font-medium' : ''}>Deploy</span>
        <span className="text-[#A1A1AA]" aria-hidden="true">→</span>
        <span>Observe</span>
      </div>

      
      {/* Blueprint state machine — creating→provisioning→loading→ready + idle branch as numbered cells */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium tracking-wide text-[#A1A1AA]">Deployment state machine — creating → provisioning → loading → ready + idle branch</p>
          <div className="flex min-h-[20px] items-center gap-2 font-mono text-xs" aria-live="polite" aria-atomic="true">
            <span
              className={`inline-flex items-center gap-1.5 ${isPolling ? 'text-[#6366F1]' : 'invisible'} motion-safe:transition-opacity motion-reduce:transition-none`}
              role="status"
              aria-hidden={!isPolling}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              polling <span aria-hidden="true">·</span> {DEPLOYMENT_POLL_MS / 1000}s
            </span>
            <span className="sr-only">{isPolling ? `Polling every ${DEPLOYMENT_POLL_MS / 1000} seconds` : 'Idle'}</span>
          </div>
        </div>
        <BlueprintGrid className="gap-px bg-[#222225] rounded-none overflow-hidden" cols={2}>
          {MAIN_FLOW.map((s, idx) => {
            const n = String(idx + 1).padStart(2, '0')
            return (
              <NumberedRow
                key={s}
                num={n}
                title={s}
                description={STATE_DESCRIPTIONS[s]}
                className="focus-visible:ring-[#6366F1]"
              >
                <span className="mt-1 inline-flex">
                  <Badge variant={stateBadge(s) as never} className="font-mono text-xs">{s}</Badge>
                </span>
              </NumberedRow>
            )
          })}
          {IDLE_BRANCH.map((s, idx) => {
            const n = String(MAIN_FLOW.length + idx + 1).padStart(2, '0')
            return (
              <NumberedRow
                key={s}
                num={n}
                title={s}
                description={STATE_DESCRIPTIONS[s]}
                className="focus-visible:ring-[#6366F1]"
              >
                <span className="mt-1 inline-flex">
                  <Badge variant={stateBadge(s) as never} className="font-mono text-xs">{s}</Badge>
                </span>
              </NumberedRow>
            )
          })}
          {AUX_STATES.map((s, idx) => {
            const n = String(MAIN_FLOW.length + IDLE_BRANCH.length + idx + 1).padStart(2, '0')
            return (
              <NumberedRow
                key={s}
                num={n}
                title={s}
                description={STATE_DESCRIPTIONS[s]}
                className="focus-visible:ring-[#6366F1]"
              >
                <span className="mt-1 inline-flex">
                  <Badge variant={stateBadge(s) as never} className="font-mono text-xs">{s}</Badge>
                </span>
              </NumberedRow>
            )
          })}
        </BlueprintGrid>
        <p className="font-mono text-xs text-[#A1A1AA]">Polling every {DEPLOYMENT_POLL_MS / 1000}s while in creating, provisioning, loading, cold_starting, scaling_down — indicator reserves layout to avoid shift.</p>
      </div>

<Card>
        <CardHeader>
          <CardTitle>1 <span aria-hidden="true">·</span> Sizing Plan</CardTitle>
          <CardDescription>Preview resource requirements and cost before deploying.</CardDescription>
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
                    return <option key={String(mr.id ?? mr.name ?? '')} value={String(mr.id ?? '')}>{String(mr.name ?? String(mr.id ?? '—'))} <span aria-hidden="true">·</span> {shortId(mr.id)}</option>
                  })}
                </Select>
              </div>
              <span className="block text-xs leading-none text-[#A1A1AA]">Required</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-versionId">Version</Label>
              <div className="flex gap-2">
                <Input id="dep-versionId" value={versionId} onChange={(e) => setVersionId(e.target.value)} placeholder="available version" className="flex-1 font-mono text-xs" disabled={!modelId} />
                <Select value={versionId} onChange={(e) => setVersionId(e.target.value)} className="w-36 shrink-0 font-mono text-xs" disabled={!modelId || versionsQ.isLoading} aria-label="Select version">
                  <option value="">{!modelId ? '— pick model first —' : versionsQ.isLoading ? 'Loading…' : availableVersions.length ? '— available —' : 'No available versions'}</option>
                  {availableVersions.map((v) => {
                    const vr = v as unknown as Record<string, unknown>
                    return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
                  })}
                  {versions.filter((v) => String((v as unknown as Record<string, unknown>).lifecycleState) !== 'available' && (v as unknown as Record<string, unknown>).lifecycleState).length > 0 ? (
                    <optgroup label="other states">
                      {versions.filter((v) => String((v as unknown as Record<string, unknown>).lifecycleState) !== 'available').map((v) => {
                        const vr = v as unknown as Record<string, unknown>
                        return <option key={String(vr.id ?? '')} value={String(vr.id ?? '')}>{shortId(vr.id)} <span aria-hidden="true">·</span> {String(vr.lifecycleState ?? '—')}</option>
                      })}
                    </optgroup>
                  ) : null}
                </Select>
              </div>
              <span className="block text-xs leading-none text-[#A1A1AA]">Required <span aria-hidden="true">·</span> Available versions only</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sizing-gpuType">GPU Type</Label>
              <Select id="sizing-gpuType" value={effectiveGpuType} onChange={(e) => setGpuType(e.target.value)}>
                {gpus.length === 0 ? <option value="">{catalogQ.isLoading ? 'Loading catalog…' : 'No GPU catalog'}</option> : null}
                {gpus.map((g) => {
                  const gr = g as unknown as Record<string, unknown>
                  return <option key={String(gr.id ?? '')} value={String(gr.id ?? '')}>{String(gr.id ?? '—')} <span aria-hidden="true">·</span> {String(gr.vramMb ?? '—')}MB ¥{String(gr.pricePerSecondCny ?? '?')}/s</option>
                })}
              </Select>
              <span className="block text-xs leading-none text-[#A1A1AA]">Available GPU types</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sizing-gpuCount">GPU Count</Label>
              <Select id="sizing-gpuCount" value={String(gpuCount)} onChange={(e) => setGpuCount(Number(e.target.value))}>
                {[1, 2, 4, 8].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </Select>
              <span className="block text-xs leading-none text-[#A1A1AA]">Select count</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="default"
              onClick={handlePlan}
              loading={planLoading}
              disabled={!modelId.trim() || !versionId.trim()}
            >
              Preview resources
            </Button>
            <Button size="sm" variant="outline" onClick={() => catalogQ.refetch()}>Refresh</Button>
            {!plan ? <span className="inline-flex items-center text-xs text-[#A1A1AA]">Preview resources before deploying</span> : null}
          </div>

          {plan && (
            <div className="space-y-2 rounded-none border border-[#222225] bg-[#111113] p-4">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#FAFAFA]">
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" />{plan.gpuType}×{plan.gpuCount}</span>
                <span className="text-[#A1A1AA]">tp:{plan.tensorParallelSize}</span>
                <span className="text-[#A1A1AA]">pp:{plan.pipelineParallelSize}</span>
                <span className="text-[#A1A1AA]" aria-hidden="true">·</span>
                <span>¥{plan.costPreview?.pricePerSecondCny ?? '?'} /s</span>
                {plan.costPreview?.pricePerHourCny != null && (
                  <span className="text-[#A1A1AA]">¥{plan.costPreview.pricePerHourCny}/h</span>
                )}
                <span className="rounded-full bg-[#22c55e] px-2 py-0.5 font-mono text-xs font-semibold text-white">validated</span>
              </div>
              <div className="text-xs leading-5 text-[#A1A1AA]">Deployment will use the planned resources. Ensure VRAM meets requirements.</div>
            </div>
          )}

          {!plan && modelId.trim() && versionId.trim() && effectiveGpuType ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#222225] pt-3">
              <span className="text-xs text-[#A1A1AA]">Advanced</span>
              <Button size="sm" variant="outline" onClick={() => create.mutate()} loading={create.isPending} className="font-mono text-xs">
                Skip preview — deploy directly
              </Button>
              <span className="text-xs text-[#A1A1AA] max-w-[50ch]">Validates server-side; may fail with INSUFFICIENT_VRAM. Use sizing/validate-override if needed.</span>
            </div>
          ) : null}

          {planErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{planErr}</div>}
          {catalogQ.isError && (
            <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">
              {catalogQ.error instanceof Error ? catalogQ.error.message : 'Failed to load GPU catalog'}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className={!plan ? 'opacity-80' : undefined}>
        <CardHeader>
          <CardTitle>2 <span aria-hidden="true">·</span> Deploy</CardTitle>
          <CardDescription>Configure and launch your deployment — uses validated plan.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="dep-name">Deployment name</Label>
              <Input id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="my-deployment" />
              <span className="block text-xs leading-none text-[#A1A1AA]">Used as model name for inference</span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-idle">Idle timeout (seconds)</Label>
              <Input id="dep-idle" type="number" min={60} max={3600} value={String(idleTimeout)} onChange={(e) => setIdleTimeout(Number(e.target.value) || 300)} />
              <span className="block text-xs leading-4 text-[#A1A1AA]">Auto-scales to zero after idle timeout</span>
            </div>
            <div className="space-y-1.5">
              <Label>Planned resources</Label>
              <div className="flex items-center gap-2 rounded-none border border-[#222225] bg-[#111113] px-3 py-2.5 font-mono text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" />
                  {plan ? `${plan.gpuType}×${plan.gpuCount} · TP:${plan.tensorParallelSize} PP:${plan.pipelineParallelSize} · ¥${plan.costPreview?.pricePerSecondCny}/s` : `${effectiveGpuType || '—'}×${gpuCount} · Manual`}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto h-6 px-2 font-mono text-xs"
                  onClick={() => {
                    document.getElementById('sizing-gpuType')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                    document.getElementById('sizing-gpuType')?.focus()
                  }}
                >
                  Edit
                </Button>
              </div>
              <span className="block text-xs leading-none text-[#A1A1AA]">{plan ? `Planned: ${plan.gpuType}×${plan.gpuCount}` : 'Preview required'}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={plan ? 'default' : 'outline'}
              onClick={() => create.mutate()}
              loading={create.isPending}
              disabled={!modelId.trim() || !versionId.trim() || !effectiveGpuType || !plan}
              title={!plan ? 'Preview resources first — validated plan required' : undefined}
              aria-describedby={!plan ? 'deploy-help' : undefined}
            >
              {plan ? 'Deploy' : 'Deploy — needs preview'}
            </Button>
            {!plan ? <span id="deploy-help" className="sr-only">Validated sizing plan required before deploy</span> : null}
            <Button size="sm" variant="ghost" onClick={() => list.refetch()}>Refresh</Button>
          </div>

          {deployErr && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">{deployErr}</div>}
          {create.isSuccess && <div role="status" aria-live="polite" className="rounded-none border border-[#222225] bg-[#111113] p-3 text-xs text-[#FAFAFA]">Deployed — status will update automatically</div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Deployments</CardTitle>
          <CardDescription>Your deployments — status updates automatically.</CardDescription>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <ListSkeleton count={3} />
          ) : list.isError ? (
            <ListError message={list.error instanceof Error ? list.error.message : 'Failed to load deployments'} onRetry={() => list.refetch()} />
          ) : deployments.length === 0 ? (
            <ListEmpty
              variant="empty"
              illustration="deployments"
              title="暂无部署 · No deployments yet"
              description="先完成资源预估（Sizing Plan），再发布为在线服务。需要一个 available 的模型版本。"
              action={
                <Button
                  type="button"
                  variant="default"
                  className="min-h-11 rounded-full px-5 text-sm font-medium"
                  onClick={() => {
                    document.getElementById('sizing-gpuType')?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                    document.getElementById('sizing-gpuType')?.focus()
                  }}
                >
                  去预估并部署 · Sizing & Deploy
                </Button>
              }
            />
          ) : (
            <div className="space-y-2 motion-list">
              {deployments.map((d) => {
                const dr = d as unknown as Record<string, unknown>
                const dState = String(dr.state ?? 'unknown')
                const isPolling = !!POLLING_STATES[dState]
                const nameStr = String(dr.name ?? String(dr.id ?? '—'))
                return (
                  <ListRow
                    key={String(dr.id ?? dr.name ?? '')}
                    id={String(dr.id ?? '')}
                    title={nameStr}
                    badgeLabel={dState}
                    primarySpec={`${String(dr.gpuType ?? '—')}×${String(dr.gpuCount ?? '—')}${isPolling ? ' · polling' : ''}`}
                    createdAt={dr.createdAt}
                    href={`/deployments/${String(dr.id ?? '')}`}
                    ariaLabel={`${nameStr} ${dState} ${String(dr.gpuType ?? '')}×${String(dr.gpuCount ?? '')}`}
                    expandContent={
                      <div className="space-y-1 font-mono text-xs">
                        <div className="flex items-center gap-2">
                          <span>version</span>
                          <CopyableId id={dr.versionId} />
                          <span aria-hidden="true">·</span>
                          <span>idle {String(dr.idleTimeoutSeconds ?? '—')}s</span>
                        </div>
                        {dr.endpointUrl ? <div className="truncate">endpoint {String(dr.endpointUrl)}</div> : <div className="text-[#A1A1AA]">no endpoint yet</div>}
                      </div>
                    }
                  />
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
