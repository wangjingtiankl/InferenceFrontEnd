import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { Dataset } from '@/types/api'

type DatasetsListResponse =
  | { datasets: Dataset[] }
  | { data: Dataset[] }
  | { data: { datasets: Dataset[] } }
  | { success: boolean; data: { datasets: Dataset[] } }
  | { success: boolean; data: Dataset[] }
  | Dataset[]

function extractDatasets(raw: unknown): Dataset[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as Dataset[]
  if (raw && typeof raw === 'object' && 'datasets' in raw) {
    const v = raw.datasets
    if (Array.isArray(v)) return v as Dataset[]
  }
  if (raw && typeof raw === 'object' && 'data' in raw) {
    const d = raw.data
    if (Array.isArray(d)) return d as Dataset[]
    if (d && typeof d === 'object' && 'datasets' in d) {
      const nested = d.datasets
      if (Array.isArray(nested)) return nested as Dataset[]
    }
  }
  return []
}

export function Datasets() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [source, setSource] = useState('')
  const [format, setFormat] = useState<Dataset['format']>('jsonl')
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['datasets', activeOrgId],
    queryFn: () => apiFetch<DatasetsListResponse | unknown>('/datasets', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const create = useMutation({
    mutationFn: () =>
      apiFetch<{ dataset: Dataset }>('/datasets', {
        method: 'POST',
        body: JSON.stringify({
          orgId: activeOrgId,
          name,
          format,
          schema: { fields: { input: 'text', output: 'text' } },
          rowCount: 100,
          manifestUri: source || `s3://manual/${name || 'dataset'}/manifest.json`,
        }),
      }),
    onSuccess: () => {
      setErr(null)
      setOk('Dataset created')
      setName('')
      setSource('')
      void qc.invalidateQueries({ queryKey: ['datasets', activeOrgId] })
    },
    onError: (e) => {
      setOk(null)
      if (e instanceof ApiError) setErr(`${e.code}: ${e.message}`)
      else if (e instanceof Error) setErr(e.message)
      else setErr('Failed to create dataset')
    },
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  const datasets = extractDatasets(list.data as unknown)
  const count = datasets.length

  return (
    <div className="space-y-6">
      {/* Header: serif Display + Badge count */}
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)]">数据集 Datasets</h1>
          <p className="font-mono text-xs text-zinc-500">GET /datasets?orgId= · POST /datasets {'{'}orgId,name,format,schema:{'{'}fields{'}'},rowCount,manifestUri{'}'}</p>
        </div>
        <Badge variant="outline" className="font-mono text-xs">
          {count}
        </Badge>
      </div>

      {/* Create Card */}
      <Card>
        <CardHeader>
          <CardTitle>Create dataset</CardTitle>
          <CardDescription>
            <code className="font-mono text-xs">POST /datasets {'{'}orgId,name,format,schema:{'{'}fields{'}'},rowCount,manifestUri{'}'}</code> — via{' '}
            <span className="font-mono text-xs">apiFetch</span>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ds-name">Name</Label>
              <Input id="ds-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="my-dataset" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ds-source">Source</Label>
              <Input
                id="ds-source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="s3://bucket/datasets/my-ds/manifest.json"
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ds-format">Format</Label>
              <Select id="ds-format" value={format} onChange={(e) => setFormat(e.target.value as Dataset['format'])}>
                <option value="jsonl">jsonl</option>
                <option value="csv">csv</option>
                <option value="parquet">parquet</option>
                <option value="hf_dataset">hf_dataset</option>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              onClick={() => {
                setErr(null)
                setOk(null)
                create.mutate()
              }}
              disabled={!name.trim() || !source.trim() || create.isPending}
            >
              {create.isPending ? 'Creating…' : 'Create'}
            </Button>
            <span className="font-mono text-[10px] text-zinc-500">orgId={activeOrgId.slice(0, 8)}…</span>
          </div>
          {err && <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">{err}</div>}
          {ok && <div className="rounded bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{ok}</div>}
        </CardContent>
      </Card>

      {/* List */}
      {list.isLoading ? (
        <div className="text-sm text-zinc-500">Loading…</div>
      ) : list.isError ? (
        <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          {list.error instanceof ApiError
            ? `${list.error.code}: ${list.error.message}`
            : list.error instanceof Error
              ? list.error.message
              : 'Failed to load datasets'}
        </div>
      ) : datasets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-8 text-center">
          <p className="text-sm font-medium text-[oklch(0.21_0.015_55)]">No datasets yet</p>
          <p className="mt-1 font-mono text-xs text-zinc-500">Create one above, then use it in Training to submit a job.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {datasets.map((d) => (
            <div
              key={d.id}
              className="rounded border border-[oklch(0.92_0.01_75)] bg-white p-4 hover:bg-[oklch(0.98_0.012_75)] transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-[oklch(0.21_0.015_55)] truncate">{d.name}</div>
                  <div className="mt-1 font-mono text-xs text-zinc-500 break-all">{d.id}</div>
                </div>
                <Badge variant="outline" className="shrink-0 font-mono text-[10px]">
                  {d.format}
                </Badge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[10px] text-zinc-500 break-all">
                <span>{d.manifestUri ?? source}</span>
                <span className="text-zinc-300">·</span>
                <span>{new Date(d.createdAt).toLocaleString()}</span>
              </div>
              <div className="mt-1 font-mono text-[10px] text-zinc-400">{d.createdAt}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
