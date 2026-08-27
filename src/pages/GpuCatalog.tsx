import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import type { GpuType } from '@/types/api'

export function GpuCatalog() {
  const { activeOrgId } = useOrg()
  const [gpuType, setGpuType] = useState('A100-80G')
  const catalog = useQuery({
    queryKey: ['gpu-catalog', activeOrgId],
    queryFn: () => apiFetch<{ gpus: GpuType[] }>('/gpu/catalog', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })
  const capacity = useQuery({
    queryKey: ['gpu-capacity', gpuType, activeOrgId],
    queryFn: () => apiFetch<unknown>(`/gpu/capacity/${gpuType}`, { orgId: activeOrgId ?? undefined }),
    enabled: false,
  })
  const dispatch = useQuery({
    queryKey: ['dispatch-runtimes'],
    queryFn: () => apiFetch<unknown>('/dispatch/runtimes'),
    enabled: false,
  })
  const pool = useQuery({
    queryKey: ['pool', activeOrgId],
    queryFn: () => apiFetch<unknown>('/pool/state', { orgId: activeOrgId ?? undefined }),
    enabled: false,
  })
  const queue = useQuery({
    queryKey: ['queue', activeOrgId],
    queryFn: () => apiFetch<unknown>('/queue/state', { orgId: activeOrgId ?? undefined }),
    enabled: false,
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">GPU & Infra</h1>
      <Card>
        <CardHeader><CardTitle>Catalog</CardTitle><CardDescription><code>GET /gpu/catalog?orgId=</code> — pricing per second (CNY).</CardDescription></CardHeader>
        <CardContent>
          {catalog.isLoading ? <div className="text-sm text-zinc-500">Loading…</div>
            : catalog.isError ? <div className="text-sm text-red-600">{catalog.error instanceof Error ? catalog.error.message : 'Failed'}</div>
            : <div className="grid gap-2 md:grid-cols-3">{catalog.data?.gpus.map(g=> <div key={g.id} className="rounded border p-3"><div className="font-medium">{g.id}</div><div className="text-sm text-zinc-600">{g.vramMb} MB · ¥{g.pricePerSecondCny}/s</div></div>)}</div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Capacity & Ops</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2"><Input value={gpuType} onChange={e=>setGpuType(e.target.value)} className="w-48" placeholder="A100-80G" /><Button size="sm" variant="outline" onClick={()=> void capacity.refetch()}>GET /gpu/capacity/{gpuType}</Button></div>
          {capacity.data ? <pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(capacity.data, null, 2)}</pre> : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={()=> void dispatch.refetch()}>GET /dispatch/runtimes</Button>
            <Button size="sm" variant="outline" onClick={()=> void pool.refetch()}>GET /pool/state</Button>
            <Button size="sm" variant="outline" onClick={()=> void queue.refetch()}>GET /queue/state</Button>
          </div>
          {dispatch.data ? <div><Label>Dispatch runtimes</Label><pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(dispatch.data, null, 2)}</pre></div> : null}
          {pool.data ? <div><Label>Pool state</Label><pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(pool.data, null, 2)}</pre></div> : null}
          {queue.data ? <div><Label>Queue state</Label><pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(queue.data, null, 2)}</pre></div> : null}
        </CardContent>
      </Card>
    </div>
  )
}
