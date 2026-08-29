import { useState } from 'react'
import { Link } from 'react-router-dom'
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

function safeDate(v: unknown): string {
  if (v == null || v === '') return '—'
  try {
    const d = new Date(String(v))
    if (Number.isNaN(d.getTime())) return String(v)
    // stable ISO yyyy-mm-dd HH:mm (UTC) — locale-independent for mono block
    return d.toISOString().slice(0, 16).replace('T', ' ')
  } catch {
    return String(v ?? '—')
  }
}

function truncateMiddle(s: string, max = 40): string {
  if (s.length <= max) return s
  const half = Math.floor((max - 1) / 2)
  return `${s.slice(0, half)}…${s.slice(s.length - half)}`
}

function extractDatasets(raw: unknown): Dataset[] {
  if (raw == null) return []
  if (Array.isArray(raw)) return raw as Dataset[]
  if (typeof raw !== 'object') return []
  const r = raw as Record<string, unknown>
  if (Array.isArray(r.datasets)) return r.datasets as Dataset[]
  if ('data' in r) {
    const d = r.data
    if (Array.isArray(d)) return d as Dataset[]
    if (d && typeof d === 'object') {
      const dr = d as Record<string, unknown>
      if (Array.isArray(dr.datasets)) return dr.datasets as Dataset[]
      if (Array.isArray(dr.data)) return dr.data as Dataset[]
      if (dr.data && typeof dr.data === 'object') {
        const inner = dr.data as Record<string, unknown>
        if (Array.isArray(inner.datasets)) return inner.datasets as Dataset[]
        if (Array.isArray(inner.data)) return inner.data as Dataset[]
      }
    }
  }
  return []
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to prompt fallback
  }
  try {
    // fallback for insecure contexts — prompt lets user copy manually
    window.prompt('Copy to clipboard: Ctrl+C, Enter', text)
    return false
  } catch {
    return false
  }
}

export function Datasets() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [source, setSource] = useState('')
  const [format, setFormat] = useState<Dataset['format']>('jsonl')
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [nameErr, setNameErr] = useState<string | null>(null)
  const [sourceErr, setSourceErr] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [copiedManifest, setCopiedManifest] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [formatFilter, setFormatFilter] = useState<Dataset['format'] | 'all'>('all')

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
      setNameErr(null)
      setSourceErr(null)
      void qc.invalidateQueries({ queryKey: ['datasets', activeOrgId] })
    },
    onError: (e) => {
      setOk(null)
      if (e instanceof ApiError) setErr(`${e.code}: ${e.message}`)
      else if (e instanceof Error) setErr(e.message)
      else setErr('Failed to create dataset')
    },
  })

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErr(null)
    setOk(null)
    const nErr = !name.trim() ? 'Name required' : null
    const s = source.trim()
    const sErr = !s ? 'Source required' : !s.startsWith('s3://') ? 'Source must start with s3://' : null
    setNameErr(nErr)
    setSourceErr(sErr)
    if (nErr || sErr) {
      if (nErr) document.getElementById('ds-name')?.focus()
      else document.getElementById('ds-source')?.focus()
      return
    }
    create.mutate()
  }

  async function handleCopyId(id: string) {
    await copyToClipboard(id)
    setCopiedId(id)
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500)
  }

  async function handleCopyManifest(uri: string) {
    await copyToClipboard(uri)
    setCopiedManifest(uri)
    window.setTimeout(() => setCopiedManifest((prev) => (prev === uri ? null : prev)), 1500)
  }

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>

  const datasets = extractDatasets(list.data as unknown)
  const count = datasets.length

  // derived filtered + sorted (newest first)
  const filteredDatasets = [...datasets]
    .filter((d) => {
      const dr = d as unknown as Record<string, unknown>
      const byFormat = formatFilter === 'all' ? true : String(dr.format) === formatFilter
      if (!byFormat) return false
      if (!q.trim()) return true
      const needle = q.trim().toLowerCase()
      const nameStr = String(dr.name ?? '').toLowerCase()
      const idStr = String(dr.id ?? '').toLowerCase()
      return nameStr.includes(needle) || idStr.includes(needle)
    })
    .sort((a, b) => {
      const ar = a as unknown as Record<string, unknown>
      const br = b as unknown as Record<string, unknown>
      const at = ar.createdAt ? new Date(String(ar.createdAt)).getTime() : 0
      const bt = br.createdAt ? new Date(String(br.createdAt)).getTime() : 0
      const an = Number.isNaN(at) ? 0 : at
      const bn = Number.isNaN(bt) ? 0 : bt
      return bn - an
    })

  const formats: Array<Dataset['format']> = ['jsonl', 'csv', 'parquet', 'hf_dataset']

  return (
    <div className="space-y-6">
      {/* Header: serif Display + Badge count */}
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)]">数据集 Datasets</h1>
          <p className="text-xs text-zinc-500">Manage your training datasets.</p>
        </div>
        <Badge variant="outline" className={`font-mono text-xs ${list.isLoading ? 'animate-pulse motion-reduce:animate-none' : ''}`}>
          {count}
        </Badge>
      </div>

      {/* Create Card */}
      <Card>
        <CardHeader>
          <CardTitle>Create dataset</CardTitle>
          <CardDescription>Create a new dataset for training.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="ds-name">Name *</Label>
                <Input
                  id="ds-name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (nameErr) setNameErr(null)
                  }}
                  placeholder="my-dataset"
                  aria-invalid={!!nameErr}
                  aria-describedby={nameErr ? 'ds-name-err' : undefined}
                />
                {nameErr && (
                  <p id="ds-name-err" role="alert" className="font-mono text-xs text-red-600">
                    {nameErr}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ds-source">Source *</Label>
                <Input
                  id="ds-source"
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value)
                    if (sourceErr) setSourceErr(null)
                  }}
                  placeholder="s3://bucket/datasets/my-ds/manifest.json"
                  className="font-mono text-xs"
                  aria-invalid={!!sourceErr}
                  aria-describedby={sourceErr ? 'ds-source-err' : 'ds-source-help'}
                />
                {sourceErr ? (
                  <p id="ds-source-err" role="alert" className="font-mono text-xs text-red-600">
                    {sourceErr}
                  </p>
                ) : (
                  <p id="ds-source-help" className="font-mono text-[10px] text-[oklch(0.50_0.02_55)]">
                    s3://bucket/datasets/my-ds/manifest.json — JSONL with input/output fields. Auto:
                    s3://manual/&lt;name&gt;/manifest.json if empty
                  </p>
                )}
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
            <div className="rounded bg-[oklch(0.98_0.012_75)] border border-[oklch(0.92_0.01_75)] p-2.5 flex flex-wrap items-center gap-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">
              <span>schema: {'{input:text, output:text}'}</span>
              <span className="text-zinc-300" aria-hidden="true">·</span>
              <span>rowCount: 100 (default, server counts if empty)</span>
              <Badge variant="outline" className="ml-auto font-mono text-[10px]">
                Default
              </Badge>
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? 'Creating…' : 'Create'}
              </Button>
            </div>
          </form>
          {err && (
            <div role="alert" className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              {err}
            </div>
          )}
          {ok && <div className="rounded bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{ok}</div>}
        </CardContent>
      </Card>

      {/* List */}
      {list.isLoading ? (
        <div className="grid gap-3" aria-busy="true" aria-live="polite">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded border border-[oklch(0.92_0.01_75)] bg-white p-4 animate-pulse motion-reduce:animate-none"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 bg-zinc-100 rounded w-1/3" />
                  <div className="h-3 bg-zinc-100 rounded w-full" />
                </div>
                <div className="h-5 w-16 bg-zinc-100 rounded-full shrink-0" />
              </div>
              <div className="mt-3 h-3 bg-zinc-100 rounded w-2/3" />
            </div>
          ))}
        </div>
      ) : list.isError ? (
        <div
          role="alert"
          aria-live="polite"
          className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3"
        >
          <span>
            {list.error instanceof ApiError
              ? `${list.error.code}: ${list.error.message}`
              : list.error instanceof Error
                ? list.error.message
                : 'Failed to load datasets'}
          </span>
          <Button variant="outline" size="sm" onClick={() => list.refetch()}>
            Retry
          </Button>
        </div>
      ) : datasets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center">
          <p className="font-serif text-sm font-medium text-[oklch(0.50_0.02_55)]">暂无数据集 <span aria-hidden="true">·</span> No datasets yet</p>
          <Button
            variant="default"
            className="mt-3 h-9 rounded-xl bg-[oklch(0.58_0.14_35)]"
            onClick={() => {
              const el = document.getElementById('ds-name') as HTMLInputElement | null
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              window.setTimeout(() => el?.focus(), 250)
            }}
          >
            Create first dataset
          </Button>
          <p className="mt-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">Create one above, then use it in Training to submit a job.</p>
        </div>
      ) : (
        <div aria-live="polite" aria-atomic="false" className="space-y-3">
          {/* Toolbar: search + format filter */}
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Search name or id…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-8 w-48 font-mono text-xs"
              aria-label="Search datasets"
            />
            <div className="flex items-center gap-1 flex-wrap">
              <Button
                variant={formatFilter === 'all' ? 'default' : 'outline'}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setFormatFilter('all')}
              >
                All
              </Button>
              {formats.map((f) => (
                <Button
                  key={f}
                  variant={formatFilter === f ? 'default' : 'outline'}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setFormatFilter(f)}
                >
                  {f}
                </Button>
              ))}
            </div>
          </div>

          {filteredDatasets.length === 0 ? (
            <div className="rounded border border-[oklch(0.92_0.01_75)] bg-white p-6 text-center text-sm text-zinc-500">
              No datasets match filter.
            </div>
          ) : filteredDatasets.length > 12 ? (
            <div className="overflow-auto rounded border border-[oklch(0.92_0.01_75)] bg-white">
              <table className="w-full text-sm">
                <thead className="bg-[oklch(0.98_0.012_75)] border-b border-[oklch(0.92_0.01_75)]">
                  <tr className="text-xs font-medium text-[oklch(0.50_0.02_55)]">
                    <th className="px-3 py-2 text-left">Name</th>
                    <th className="px-3 py-2 text-left">Format</th>
                    <th className="px-3 py-2 text-right">Rows</th>
                    <th className="px-3 py-2 text-left">Created</th>
                    <th className="px-3 py-2 text-left">Manifest</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDatasets.map((d) => {
                    const dr = d as unknown as Record<string, unknown>
                    const idStr = String(dr.id ?? '—')
                    const manifestStr = String(dr.manifestUri ?? '—')
                    return (
                      <tr key={String(dr.id ?? dr.name ?? idStr)} className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                        <td className="px-3 py-2 max-w-[180px] truncate" title={String(dr.name ?? idStr)}>
                          {String(dr.name ?? idStr)}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant="outline" className="font-mono text-xs">
                            {String(dr.format ?? '—')}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-xs">
                          {dr.rowCount != null
                            ? typeof dr.rowCount === 'number'
                              ? dr.rowCount.toLocaleString()
                              : String(dr.rowCount)
                            : '—'}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-zinc-500 whitespace-nowrap">{safeDate(dr.createdAt)}</td>
                        <td className="px-3 py-2">
                          <span className="inline-flex items-center gap-1">
                            <span className="font-mono text-xs text-zinc-500 break-words [overflow-wrap:anywhere]" title={manifestStr}>
                              {truncateMiddle(manifestStr, 40)}
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-[10px] font-mono shrink-0"
                              onClick={() => handleCopyManifest(manifestStr)}
                              aria-label={`Copy manifest ${manifestStr}`}
                            >
                              {copiedManifest === manifestStr ? 'Copied' : 'Copy'}
                            </Button>
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Link
                            to={`/training?datasetId=${encodeURIComponent(idStr)}`}
                            className="inline-flex h-8 items-center justify-center rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 text-xs font-medium text-[oklch(0.21_0.015_55)] hover:bg-[oklch(0.98_0.012_75)]"
                          >
                            Use in Training
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid gap-3">
              {filteredDatasets.map((d) => {
                const dr = d as unknown as Record<string, unknown>
                const idStr = String(dr.id ?? '—')
                const manifestStr = String(dr.manifestUri ?? '—')
                const nameStr = String(dr.name ?? idStr)
                return (
                  <div
                    key={String(dr.id ?? dr.name ?? '')}
                    className="rounded border border-[oklch(0.92_0.01_75)] bg-white p-4 hover:bg-[oklch(0.98_0.012_75)] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div
                          className="font-medium text-[oklch(0.21_0.015_55)] truncate"
                          title={nameStr}
                        >
                          {nameStr}
                        </div>
                        <div className="mt-1 flex items-center gap-1 min-w-0">
                          <span className="font-mono text-xs text-zinc-500 break-words [overflow-wrap:anywhere]">{idStr}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 px-2 text-[10px] font-mono shrink-0"
                            onClick={() => handleCopyId(idStr)}
                            aria-label={`Copy id ${idStr}`}
                          >
                            {copiedId === idStr ? 'Copied' : 'Copy'}
                          </Button>
                        </div>
                      </div>
                      <Badge variant="outline" className="shrink-0 font-mono text-xs">
                        {String(dr.format ?? '—')}
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-zinc-500 break-words [overflow-wrap:anywhere]">
                      <span className="inline-flex items-center gap-1 min-w-0">
                        <span className="break-words [overflow-wrap:anywhere]">{manifestStr}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[10px] font-mono shrink-0"
                          onClick={() => handleCopyManifest(manifestStr)}
                          aria-label={`Copy manifest ${manifestStr}`}
                        >
                          {copiedManifest === manifestStr ? 'Copied' : 'Copy'}
                        </Button>
                      </span>
                      <span className="text-zinc-300" aria-hidden="true">·</span>
                      <span>{safeDate(dr.createdAt)}</span>
                      {dr.rowCount != null ? (
                        <>
                          <span className="text-zinc-300" aria-hidden="true">·</span>
                          <span>{typeof dr.rowCount === 'number' ? dr.rowCount.toLocaleString() : String(dr.rowCount)} rows</span>
                        </>
                      ) : null}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[oklch(0.92_0.01_75)] pt-3">
                      <span className="font-mono text-[10px] text-zinc-400">id copied via button</span>
                      <Link
                        to={`/training?datasetId=${encodeURIComponent(idStr)}`}
                        className="text-xs font-medium text-[oklch(0.58_0.14_35)] hover:underline"
                      >
                        Use in Training <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
