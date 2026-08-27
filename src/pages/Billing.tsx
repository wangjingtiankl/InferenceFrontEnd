import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'

export function Billing() {
  const { activeOrgId } = useOrg()
  const [from] = useState(new Date(Date.now() - 7*24*3600*1000).toISOString())
  const [to] = useState(new Date().toISOString())
  const inference = useQuery({
    queryKey: ['billing-inference', activeOrgId],
    queryFn: () => apiFetch<unknown>(`/billing/inference/usage`, { orgId: activeOrgId ?? undefined, params: { from, to } as never }),
    enabled: !!activeOrgId,
  })
  const training = useQuery({
    queryKey: ['billing-training', activeOrgId],
    queryFn: () => apiFetch<unknown>('/billing/training/usage', { orgId: activeOrgId ?? undefined }),
    enabled: false,
  })
  const storage = useQuery({
    queryKey: ['billing-storage', activeOrgId],
    queryFn: () => apiFetch<unknown>('/billing/storage/usage', { orgId: activeOrgId ?? undefined }),
    enabled: false,
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Billing</h1>
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Inference</CardTitle><CardDescription><code>GET /billing/inference/usage?orgId=&from=&to=</code></CardDescription></CardHeader>
          <CardContent>
            {inference.isLoading ? <div className="text-sm text-zinc-500">Loading…</div>
              : inference.isError ? <div className="text-sm text-red-600">{inference.error instanceof Error ? inference.error.message : 'Failed'}</div>
              : inference.data ? <pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(inference.data, null, 2)}</pre> : <div className="text-sm text-zinc-500">No data</div>}
            <Button size="sm" variant="outline" className="mt-2" onClick={()=> void inference.refetch()}>Refresh</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Training</CardTitle><CardDescription><code>GET /billing/training/usage</code></CardDescription></CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" onClick={()=> void training.refetch()}>Load</Button>
            {training.data ? <pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(training.data, null, 2)}</pre> : null}
            {training.isError ? <div className="text-sm text-red-600 mt-2">{training.error instanceof Error ? training.error.message : 'Failed'}</div> : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Storage</CardTitle><CardDescription><code>GET /billing/storage/usage</code></CardDescription></CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" onClick={()=> void storage.refetch()}>Load</Button>
            {storage.data ? <pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(storage.data, null, 2)}</pre> : null}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Estimate</CardTitle><CardDescription><code>POST /billing/training/estimate</code> — preview GPU cost.</CardDescription></CardHeader>
        <CardContent><EstimateBox /></CardContent>
      </Card>
    </div>
  )
}

function EstimateBox() {
  const { activeOrgId } = useOrg()
  const [gpuType, setGpuType] = useState('A100-80G')
  const [gpuCount, setGpuCount] = useState(1)
  const [rows, setRows] = useState(10000)
  const [result, setResult] = useState<unknown>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-4">
        <div><Label>gpuType</Label><Input value={gpuType} onChange={e=> setGpuType(e.target.value)} /></div>
        <div><Label>gpuCount</Label><Input type="number" value={gpuCount} onChange={e=> setGpuCount(Number(e.target.value))} /></div>
        <div><Label>datasetRowCount</Label><Input type="number" value={rows} onChange={e=> setRows(Number(e.target.value))} /></div>
        <div className="flex items-end"><Button className="w-full" disabled={loading} onClick={async ()=>{
          setLoading(true); setErr(null)
          try { const r = await apiFetch<unknown>('/billing/training/estimate', { method: 'POST', body: JSON.stringify({ orgId: activeOrgId, method: 'lora', gpuType, gpuCount, datasetRowCount: rows }) }); setResult(r) }
          catch(e){ setErr(e instanceof Error ? e.message : 'Failed')}
          finally{ setLoading(false)}
        }}>{loading?'Estimating…':'Estimate'}</Button></div>
      </div>
      {err ? <div className="text-sm text-red-600">{err}</div> : null}
      {result ? <pre className="overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">{JSON.stringify(result, null, 2)}</pre> : null}
    </div>
  )
}
