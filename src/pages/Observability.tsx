import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'

export function Observability() {
  const { activeOrgId } = useOrg()
  const [depId, setDepId] = useState('')
  const [jobId, setJobId] = useState('')

  const usage = useQuery({
    queryKey: ['obs-usage', activeOrgId],
    queryFn: () => apiFetch<unknown>('/observability/usage', { orgId: activeOrgId ?? undefined }),
    enabled: false,
  })
  const dep = useQuery({
    queryKey: ['obs-dep', depId, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/observability/deployments/${depId}`, { orgId: activeOrgId ?? undefined }),
    enabled: false,
  })
  const train = useQuery({
    queryKey: ['obs-train', jobId, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/observability/training/${jobId}`, { orgId: activeOrgId ?? undefined }),
    enabled: false,
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Observability</h1>
      <Card><CardDescription className="p-6">Tenant reads from Postgres (not OTel direct) — see <code>architecture.md §10</code>. Entitlements tier may limit granularity.</CardDescription></Card>
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Aggregated usage</CardTitle><CardDescription><code>GET /observability/usage?orgId=</code></CardDescription></CardHeader>
          <CardContent><Button size="sm" variant="outline" onClick={()=> void usage.refetch()}>Fetch</Button>{usage.data ? <pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(usage.data, null, 2)}</pre> : null}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Deployment metrics</CardTitle><CardDescription><code>GET /observability/deployments/:id</code></CardDescription></CardHeader>
          <CardContent className="space-y-2"><Input value={depId} onChange={e=> setDepId(e.target.value)} placeholder="deploymentId" className="font-mono text-xs" /><Button size="sm" variant="outline" onClick={()=> void dep.refetch()} disabled={!depId}>Fetch</Button>{dep.data ? <pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(dep.data, null, 2)}</pre> : null}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Training metrics</CardTitle><CardDescription><code>GET /observability/training/:jobId</code></CardDescription></CardHeader>
          <CardContent className="space-y-2"><Input value={jobId} onChange={e=> setJobId(e.target.value)} placeholder="jobId" className="font-mono text-xs" /><Button size="sm" variant="outline" onClick={()=> void train.refetch()} disabled={!jobId}>Fetch</Button>{train.data ? <pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(train.data, null, 2)}</pre> : null}</CardContent>
        </Card>
      </div>
    </div>
  )
}
