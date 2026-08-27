import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { Dataset } from '@/types/api'

export function Datasets() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [format, setFormat] = useState<Dataset['format']>('jsonl')
  const [manifestUri, setManifestUri] = useState('')
  const [rowCount, setRowCount] = useState(1000)
  const [err, setErr] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['datasets', activeOrgId],
    queryFn: () => apiFetch<{ datasets: Dataset[] }>('/datasets', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const create = useMutation({
    mutationFn: () => apiFetch<{ dataset: Dataset }>('/datasets', { method: 'POST', body: JSON.stringify({ orgId: activeOrgId, name, format, schema: { fields: { input: 'string', output: 'string' } }, manifestUri, rowCount }) }),
    onSuccess: () => { setErr(null); setName(''); setManifestUri(''); void qc.invalidateQueries({ queryKey: ['datasets', activeOrgId] }) },
    onError: (e) => setErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed'),
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Datasets</h1><Badge variant="outline">{list.data?.datasets.length ?? 0}</Badge></div>
      <Card>
        <CardHeader><CardTitle>Create dataset</CardTitle><CardDescription><code>POST /datasets {'{'}orgId, name, format, manifestUri, rowCount{'}'}</code> — manifest points to object storage (jsonl/csv/parquet/hf_dataset).</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-4">
            <div><Label>Name</Label><Input value={name} onChange={e=>setName(e.target.value)} placeholder="my-dataset" /></div>
            <div><Label>Format</Label><Select value={format} onChange={e=> setFormat(e.target.value as Dataset['format'])}><option value="jsonl">jsonl</option><option value="csv">csv</option><option value="parquet">parquet</option><option value="hf_dataset">hf_dataset</option></Select></div>
            <div><Label>Row count</Label><Input type="number" value={rowCount} onChange={e=> setRowCount(Number(e.target.value))} /></div>
            <div className="flex items-end"><Button onClick={()=> create.mutate()} disabled={!name || !manifestUri || create.isPending} className="w-full">{create.isPending ? 'Creating…' : 'Create'}</Button></div>
          </div>
          <div><Label>manifestUri</Label><Input value={manifestUri} onChange={e=> setManifestUri(e.target.value)} placeholder="datasets/{org}/my-ds/manifest.json" className="font-mono text-xs" /></div>
          {err && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}
        </CardContent>
      </Card>

      {list.isLoading ? <div className="text-sm text-zinc-500">Loading…</div>
        : list.isError ? <div className="rounded bg-red-50 p-3 text-sm text-red-700">{list.error instanceof Error ? list.error.message : 'Failed'}</div>
        : <div className="grid gap-3">
          {list.data?.datasets.map(d=> (
            <div key={d.id} className="rounded border p-4">
              <div className="font-medium">{d.name} <Badge variant="outline">{d.format}</Badge> <span className="text-xs text-zinc-500">{d.rowCount} rows</span></div>
              <div className="font-mono text-xs text-zinc-600 break-all">{d.id} · {d.manifestUri}</div>
              <div className="text-xs text-zinc-500">{new Date(d.createdAt).toLocaleString()} · fields {Object.keys(d.schema.fields ?? {}).join(', ') || '—'}</div>
            </div>
          ))}
          {list.data?.datasets.length===0 && <Card><CardContent className="p-6 text-sm text-zinc-500">No datasets. Create one, then use it in Training to submit a job.</CardContent></Card>}
        </div>}
    </div>
  )
}
