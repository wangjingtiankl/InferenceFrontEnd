import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import type { Deployment, DeploymentPlan, GpuType, ModelVersion } from '@/types/api'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

export function Deployments() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [modelId, setModelId] = useState('')
  const [versionId, setVersionId] = useState('')
  const [name, setName] = useState('')
  const [gpuCatalog, setGpuCatalog] = useState<GpuType[] | null>(null)
  const [plan, setPlan] = useState<DeploymentPlan | null>(null)
  const [err, setErr] = useState<string | null>(null)

  // parse querystring prefill for Deploy button from ModelDetail
  const qs = new URLSearchParams(window.location.search)
  const preModel = qs.get('modelId') ?? ''
  const preVer = qs.get('versionId') ?? ''
  if (preModel && !modelId) setModelId(preModel)
  if (preVer && !versionId) setVersionId(preVer)

  const list = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: () => apiFetch<{ deployments: Deployment[] }>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    refetchInterval: (q) => {
      const deps = (q.state.data as { deployments: Deployment[] } | undefined)?.deployments
      const polling = deps?.some(d => ['creating','provisioning','loading','cold_starting','scaling_down'].includes(d.state))
      return polling ? DEPLOYMENT_POLL_MS : false
    },
  })

  const catalogQ = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: () => apiFetch<{ gpus: GpuType[] }>('/gpu/catalog', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  async function fetchDetectionAndPlan() {
    if (!modelId || !versionId || !activeOrgId) { setErr('Need modelId + versionId + org'); return }
    setErr(null)
    try {
      const ver = await apiFetch<{ version: ModelVersion }>(`/models/${modelId}/versions/${versionId}`, { orgId: activeOrgId })
      if (!ver.version.detectionResult) { setErr('Version not yet detected (validating). Wait until available.'); return }
      const gpus = catalogQ.data?.gpus ?? (await apiFetch<{ gpus: GpuType[] }>('/gpu/catalog', { orgId: activeOrgId })).gpus
      setGpuCatalog(gpus)
      const p = await apiFetch<DeploymentPlan>('/sizing/plan', { method: 'POST', body: JSON.stringify({ orgId: activeOrgId, detectionResult: ver.version.detectionResult, gpuTypeCatalog: gpus }) })
      // backend may wrap in {plan} or return directly
      const planObj = (p as unknown as { plan: DeploymentPlan })?.plan ?? (p as unknown as DeploymentPlan)
      setPlan(planObj)
    } catch (e) { setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Plan failed') }
  }

  const create = useMutation({
    mutationFn: () => {
      if (!plan) throw new Error('Need plan first (click Plan)')
      return apiFetch<{ deployment: Deployment }>('/deployments', { method: 'POST', orgId: activeOrgId ?? undefined, body: JSON.stringify({ modelId, versionId, name: name || `dep-${Date.now()}`, plan, idleTimeoutSeconds: 300 }) })
    },
    onSuccess: () => { setErr(null); void qc.invalidateQueries({ queryKey: ['deployments', activeOrgId] }) },
    onError: (e) => setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Create failed'),
  })

  const del = useMutation({
    mutationFn: (id: string) => apiFetch(`/deployments/${id}`, { method: 'DELETE', orgId: activeOrgId ?? undefined }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['deployments', activeOrgId] }),
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Deployments</h1><Badge variant="outline">{list.data?.deployments.length ?? 0}</Badge></div>

      <Card>
        <CardHeader><CardTitle>Create deployment</CardTitle><CardDescription><code>POST /sizing/plan</code> (DetectionResult + catalog) → <code>POST /deployments</code> (<code>creating→provisioning→loading→ready</code>). Poll <code>GET /deployments/:id?orgId=</code> every 3s.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <div><Label>modelId</Label><Input value={modelId} onChange={e=>setModelId(e.target.value)} placeholder="from Models → Open" className="font-mono text-xs" /></div>
            <div><Label>versionId (must be available)</Label><Input value={versionId} onChange={e=>setVersionId(e.target.value)} placeholder="available version" className="font-mono text-xs" /></div>
            <div><Label>Deployment name</Label><Input value={name} onChange={e=>setName(e.target.value)} placeholder="my-deployment (routes as model field)" /></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={fetchDetectionAndPlan}>1. Plan (sizing)</Button>
            <Button size="sm" onClick={()=>create.mutate()} disabled={!plan || create.isPending || !modelId || !versionId}>{create.isPending ? 'Creating…' : '2. Create deployment'}</Button>
            <Button size="sm" variant="ghost" onClick={()=> list.refetch()}>Refresh</Button>
          </div>
          {plan && <div className="rounded bg-zinc-50 p-3 text-xs font-mono">Plan: {plan.gpuType} ×{plan.gpuCount} tp:{plan.tensorParallelSize} pp:{plan.pipelineParallelSize} · cost {plan.costPreview?.pricePerSecondCny ?? '?'} CNY/s · vram {JSON.stringify(plan.vramBreakdown ?? {}).slice(0,200)}</div>}
          {gpuCatalog && <div className="text-xs text-zinc-600">Catalog: {gpuCatalog.map(g=> `${g.id}(${g.vramMb}MB ¥${g.pricePerSecondCny}/s)`).join(' · ')}</div>}
          {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}
          <div className="text-xs text-zinc-500"><code>model</code> in <code>POST /v1/chat/completions</code> must be deployment <strong>name</strong> (not id). <code>validate-override</code> available for manual gpuType override.</div>
        </CardContent>
      </Card>

      {list.isLoading ? <div className="text-sm text-zinc-500">Loading…</div>
        : list.isError ? <div className="rounded bg-red-50 p-3 text-sm text-red-700">{list.error instanceof Error ? list.error.message : 'Failed'}</div>
        : <div className="grid gap-3">
          {list.data?.deployments.map(d=> (
            <div key={d.id} className="flex items-center justify-between rounded border p-4">
              <div className="space-y-1">
                <div className="font-medium">{d.name} <Badge variant={stateBadge(d.state) as never}>{d.state}</Badge> <span className="text-xs text-zinc-500">{d.gpuType}×{d.gpuCount}</span></div>
                <div className="font-mono text-xs text-zinc-600">{d.id} · v:{d.versionId.slice(0,8)} · {d.endpointUrl ?? 'no endpoint yet'}</div>
                <div className="text-xs text-zinc-500">{new Date(d.createdAt).toLocaleString()} · idle {d.idleTimeoutSeconds}s</div>
              </div>
              <div className="flex gap-2">
                <Link to={`/deployments/${d.id}`}><Button size="sm" variant="outline">Detail</Button></Link>
                <Link to={`/playground?deployment=${encodeURIComponent(d.name)}`}><Button size="sm" disabled={!['ready','idle'].includes(d.state)}>Playground</Button></Link>
                <Button size="sm" variant="destructive" onClick={()=> del.mutate(d.id)} disabled={del.isPending}>Delete</Button>
              </div>
            </div>
          ))}
          {list.data?.deployments.length===0 && <Card><CardContent className="p-6 text-sm text-zinc-500">No deployments. Create one above (needs an <code>available</code> version).</CardContent></Card>}
        </div>}
    </div>
  )
}
