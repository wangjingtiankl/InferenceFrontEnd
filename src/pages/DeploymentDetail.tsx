import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Deployment } from '@/types/api'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

export function DeploymentDetail() {
  const { id } = useParams()
  const { activeOrgId } = useOrg()
  const q = useQuery({
    queryKey: ['deployment', id, activeOrgId],
    queryFn: () => apiFetch<{ deployment: Deployment }>(`/deployments/${id}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!id && !!activeOrgId,
    refetchInterval: (qq) => {
      const s = (qq.state.data as { deployment: Deployment } | undefined)?.deployment.state
      return s && ['creating','provisioning','loading','cold_starting','scaling_down'].includes(s) ? DEPLOYMENT_POLL_MS : false
    },
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>
  if (q.isLoading) return <div className="text-sm text-zinc-500">Loading…</div>
  if (q.isError) return <div className="rounded bg-red-50 p-3 text-sm text-red-700">{q.error instanceof Error ? q.error.message : 'Failed'}</div>
  const d = (q.data as { deployment: Deployment }).deployment

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2"><Link to="/deployments" className="text-sm underline">← Deployments</Link><h1 className="text-xl font-semibold">{d.name}</h1><Badge variant={stateBadge(d.state) as never}>{d.state}</Badge></div>
      <Card>
        <CardHeader><CardTitle>State machine</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-2">
          <div className="font-mono text-xs break-all">{d.id}</div>
          <div>Model {d.modelId} · Version {d.versionId} · GPU {d.gpuType}×{d.gpuCount} TP:{d.tensorParallelSize} PP:{d.pipelineParallelSize}</div>
          <div>Endpoint: {d.endpointUrl ?? <span className="text-zinc-500">null until ready</span>} {d.endpointUrl && <a href={d.endpointUrl} target="_blank" className="ml-2 underline">open</a>}</div>
          <div className="text-xs text-zinc-500">Idle timeout {d.idleTimeoutSeconds}s · Created {new Date(d.createdAt).toLocaleString()}</div>
          <div className="flex gap-2 pt-2">
            <Link to={`/playground?deployment=${encodeURIComponent(d.name)}`}><Button size="sm" disabled={!['ready','idle'].includes(d.state)}>Playground</Button></Link>
            <Button size="sm" variant="outline" onClick={()=>q.refetch()}>Refresh</Button>
          </div>
          <details className="pt-2"><summary className="cursor-pointer text-xs">Raw JSON</summary><pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(d, null, 2)}</pre></details>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Flow</CardTitle></CardHeader>
        <CardContent className="text-sm text-zinc-600">
          <code>creating → provisioning</code> (PoolManager acquire) → <code>loading</code> (runtime) → <code>ready</code> → idle 300s → <code>idle → scaling_down (30s) → scaled_to_zero</code> → <code>POST /v1/*</code> triggers <code>cold_starting → provisioning</code> (returns <code>503 Retry-After:5</code>). <code>failed</code> is terminal — create replacement.
        </CardContent>
      </Card>
    </div>
  )
}
