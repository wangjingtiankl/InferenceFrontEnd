import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import type { TrainingJob, Dataset } from '@/types/api'
import { TRAINING_POLL_MS } from '@/lib/constants'

export function Training() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [baseModelId, setBaseModelId] = useState('')
  const [baseVersionId, setBaseVersionId] = useState('')
  const [datasetId, setDatasetId] = useState('')
  const [method, setMethod] = useState<TrainingJob['method']>('lora')
  const [gpuType, setGpuType] = useState('A100-80G')
  const [gpuCount, setGpuCount] = useState(1)
  const [filterState, setFilterState] = useState<string>('')
  const [err, setErr] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['training-jobs', activeOrgId, filterState],
    queryFn: () => apiFetch<{ jobs: TrainingJob[] }>('/training/jobs', { orgId: activeOrgId ?? undefined, params: filterState ? { state: filterState } : undefined } as never),
    enabled: !!activeOrgId,
    refetchInterval: (q) => {
      const jobs = (q.state.data as { jobs: TrainingJob[] } | undefined)?.jobs
      const active = jobs?.some(j=> ['queued','provisioning','initializing','running','checkpointing','finalizing','cancelling'].includes(j.state))
      return active ? TRAINING_POLL_MS : false
    },
  })

  const datasets = useQuery({
    queryKey: ['datasets', activeOrgId],
    queryFn: () => apiFetch<{ datasets: Dataset[] }>('/datasets', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const submit = useMutation({
    mutationFn: () => apiFetch<{ job: TrainingJob }>('/training/jobs', { method: 'POST', body: JSON.stringify({ orgId: activeOrgId, baseModelId, baseVersionId, datasetId, method, gpuType, gpuCount }) }),
    onSuccess: () => { setErr(null); void qc.invalidateQueries({ queryKey: ['training-jobs', activeOrgId] }) },
    onError: (e) => setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Submit failed'),
  })

  const cancel = useMutation({
    mutationFn: (id: string) => apiFetch(`/training/jobs/${id}/cancel`, { method: 'POST', body: JSON.stringify({ orgId: activeOrgId }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['training-jobs', activeOrgId] }),
  })
  const resume = useMutation({
    mutationFn: (id: string) => apiFetch(`/training/jobs/${id}/resume`, { method: 'POST', body: JSON.stringify({ orgId: activeOrgId }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['training-jobs', activeOrgId] }),
    onError: (e) => setErr(e instanceof ApiError ? `${e.code}: ${e.message} — OOM is non-recoverable, resumeCount may be exceeded` : e instanceof Error ? e.message : 'Resume failed'),
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Training</h1><div className="flex gap-2"><Select value={filterState} onChange={e=> setFilterState(e.target.value)}><option value="">All states</option><option value="queued">queued</option><option value="running">running</option><option value="failed">failed</option><option value="completed">completed</option></Select><Badge variant="outline">{list.data?.jobs.length ?? 0}</Badge></div></div>

      <Card>
        <CardHeader><CardTitle>Submit job</CardTitle><CardDescription><code>POST /training/jobs {'{'}baseModelId, baseVersionId, datasetId, method, gpuType, gpuCount{'}'}</code> → <code>queued → provisioning → initializing → running → finalizing → completed</code> (<code>outputVersionId</code> links to derived version). Concurrency gated by <code>entitlements</code> + <code>queue-policy (FIFO)</code>.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <div><Label>baseModelId</Label><Input value={baseModelId} onChange={e=>setBaseModelId(e.target.value)} className="font-mono text-xs" /></div>
            <div><Label>baseVersionId</Label><Input value={baseVersionId} onChange={e=>setBaseVersionId(e.target.value)} className="font-mono text-xs" /></div>
            <div><Label>datasetId</Label>
              <div className="flex gap-2"><Input value={datasetId} onChange={e=>setDatasetId(e.target.value)} className="font-mono text-xs" placeholder="from Datasets" /><Select value={datasetId} onChange={e=> setDatasetId(e.target.value)}><option value="">— pick —</option>{datasets.data?.datasets.map(d=> <option key={d.id} value={d.id}>{d.name}</option>)}</Select></div>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <div><Label>method</Label><Select value={method} onChange={e=> setMethod(e.target.value as TrainingJob['method'])}><option value="sft">sft</option><option value="dpo">dpo</option><option value="lora">lora</option><option value="qlora">qlora</option><option value="full_ft">full_ft</option><option value="ppo">ppo</option></Select></div>
            <div><Label>gpuType</Label><Input value={gpuType} onChange={e=>setGpuType(e.target.value)} /></div>
            <div><Label>gpuCount</Label><Input type="number" value={gpuCount} onChange={e=> setGpuCount(Number(e.target.value))} /></div>
            <div className="flex items-end"><Button onClick={()=> submit.mutate()} disabled={submit.isPending || !baseModelId || !baseVersionId || !datasetId} className="w-full">{submit.isPending ? 'Submitting…' : 'Submit'}</Button></div>
          </div>
          {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}
          <div className="text-xs text-zinc-500"><code>QUOTA_EXCEEDED/NO_CAPACITY</code> → choose other <code>gpuType</code> or retry. Poll <code>GET /training/jobs/:id?orgId=</code> every 5s; <code>completed</code> has <code>outputVersionId</code> (fine_tune lineage).</div>
        </CardContent>
      </Card>

      {list.isLoading ? <div className="text-sm text-zinc-500">Loading…</div>
        : list.isError ? <div className="rounded bg-red-50 p-3 text-sm text-red-700">{list.error instanceof Error ? list.error.message : 'Failed'}</div>
        : <div className="space-y-2">
          {list.data?.jobs.map(j=> (
            <div key={j.id} className="flex items-center justify-between rounded border p-4">
              <div className="space-y-1">
                <div className="font-medium font-mono text-xs">{j.id} <Badge variant={stateBadge(j.state) as never}>{j.state}</Badge> <span className="text-zinc-500">{j.method} · {j.gpuType}×{j.gpuCount}</span></div>
                <div className="text-xs text-zinc-600">base {j.baseModelId.slice(0,8)} / {j.baseVersionId.slice(0,8)} · dataset {j.datasetId.slice(0,8)} {j.outputVersionId && <>→ output {j.outputVersionId.slice(0,8)}</>}</div>
                {j.error && <div className="text-xs text-red-600">{j.error}</div>}
                <div className="text-xs text-zinc-500">{new Date(j.createdAt).toLocaleString()}</div>
              </div>
              <div className="flex gap-2">
                <Link to={`/training/${j.id}`}><Button size="sm" variant="outline">Detail</Button></Link>
                {['queued','provisioning','initializing','running','checkpointing'].includes(j.state) && <Button size="sm" variant="outline" onClick={()=> cancel.mutate(j.id)} disabled={cancel.isPending}>Cancel</Button>}
                {j.state==='failed' && <Button size="sm" onClick={()=> resume.mutate(j.id)} disabled={resume.isPending}>Resume</Button>}
                {j.outputVersionId && <Link to={`/models/${j.baseModelId}`}><Button size="sm" variant="ghost">View output</Button></Link>}
              </div>
            </div>
          ))}
          {list.data?.jobs.length===0 && <Card><CardContent className="p-6 text-sm text-zinc-500">No jobs. Submit one above (needs a dataset + available version).</CardContent></Card>}
        </div>}
    </div>
  )
}
