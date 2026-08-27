import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { TrainingJob } from '@/types/api'
import { TRAINING_POLL_MS } from '@/lib/constants'

export function TrainingDetail() {
  const { id } = useParams()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['job', id, activeOrgId],
    queryFn: () => apiFetch<{ job: TrainingJob; progress?: unknown; status?: unknown }>(`/training/jobs/${id}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!id && !!activeOrgId,
    refetchInterval: (qq) => {
      const s = (qq.state.data as { job: TrainingJob } | undefined)?.job.state
      return s && ['queued','provisioning','initializing','running','checkpointing','finalizing','cancelling'].includes(s) ? TRAINING_POLL_MS : false
    },
  })
  const cancel = useMutation({ mutationFn: () => apiFetch(`/training/jobs/${id}/cancel`, { method: 'POST', body: JSON.stringify({ orgId: activeOrgId }) }), onSuccess: ()=> void qc.invalidateQueries({queryKey:['job', id, activeOrgId]})})
  const resume = useMutation({ mutationFn: () => apiFetch(`/training/jobs/${id}/resume`, { method: 'POST', body: JSON.stringify({ orgId: activeOrgId }) }), onSuccess: ()=> void qc.invalidateQueries({queryKey:['job', id, activeOrgId]})})

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>
  if (q.isLoading) return <div className="text-sm text-zinc-500">Loading…</div>
  if (q.isError) return <div className="rounded bg-red-50 p-3 text-sm text-red-700">{q.error instanceof Error ? q.error.message : 'Failed'}</div>
  const { job, progress, status } = q.data as { job: TrainingJob; progress?: unknown; status?: unknown }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2"><Link to="/training" className="text-sm underline">← Training</Link><h1 className="text-xl font-semibold font-mono text-sm">{job.id}</h1><Badge variant={stateBadge(job.state) as never}>{job.state}</Badge></div>
      <Card>
        <CardHeader><CardTitle>Job</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>Method {job.method} · {job.gpuType}×{job.gpuCount} · base {job.baseModelId} / {job.baseVersionId} · dataset {job.datasetId}</div>
          <div className="font-mono text-xs break-all">outputVersionId: {job.outputVersionId ?? '—'} {job.outputVersionId && <Link to={`/models/${job.baseModelId}`} className="underline ml-2">view version</Link>}</div>
          {job.error && <div className="text-red-600">{job.error}</div>}
          <div className="flex gap-2 pt-2">
            {['queued','provisioning','initializing','running','checkpointing'].includes(job.state) && <Button size="sm" variant="outline" onClick={()=> cancel.mutate()} disabled={cancel.isPending}>Cancel</Button>}
            {job.state==='failed' && <Button size="sm" onClick={()=> resume.mutate()} disabled={resume.isPending}>Resume (if not OOM)</Button>}
            <Button size="sm" variant="ghost" onClick={()=> q.refetch()}>Refresh</Button>
          </div>
          <details className="pt-2"><summary className="cursor-pointer text-xs">Raw job</summary><pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(job, null, 2)}</pre></details>
          {progress !== undefined && <details><summary className="cursor-pointer text-xs">Progress (JSON-lines from NodeAgent)</summary><pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(progress, null, 2)}</pre></details>}
          {status !== undefined && <details><summary className="cursor-pointer text-xs">Status</summary><pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(status, null, 2)}</pre></details>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>State machine</CardTitle></CardHeader>
        <CardContent className="text-sm text-zinc-600">queued → provisioning → initializing → running → checkpointing ↔ running → finalizing → completed (fine_tune output). failed → initializing via resume (OOM = non-recoverable). cancelling → cancelled is terminal.</CardContent>
      </Card>
    </div>
  )
}
