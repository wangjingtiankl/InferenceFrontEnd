import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { IconButton } from '@/components/ui/icon-button'
import { Copy } from '@/components/ui/icon'
import { useToast } from '@/components/ui/toast'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell, NumberedRow } from '@/components/blueprint'
import { motionSafeScrollBehavior } from '@/lib/motion'
import type { Dataset } from '@/types/api'

export function Datasets() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [source, setSource] = useState('')
  const [format, setFormat] = useState<Dataset['format']>('jsonl')
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [nameErr, setNameErr] = useState<string | null>(null)
  const [sourceErr, setSourceErr] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [formatFilter, setFormatFilter] = useState<Dataset['format'] | 'all'>('all')

  const list = useQuery({
    queryKey: ['datasets', activeOrgId],
    queryFn: () => apiFetch<Dataset[]>('/datasets', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const create = useMutation({
    mutationFn: () =>
      apiFetch<Dataset>('/datasets', {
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
      const createdName = name.trim()
      setErr(null)
      setOk('Dataset created')
      setName('')
      setSource('')
      setNameErr(null)
      setSourceErr(null)
      void qc.invalidateQueries({ queryKey: ['datasets', activeOrgId] })
      toast({ variant: 'success', title: 'Dataset created', description: createdName })
    },
    onError: (e) => {
      setOk(null)
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed to create dataset'
      setErr(msg)
      toast({ variant: 'error', title: 'Create failed', description: msg })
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

  if (!activeOrgId) {
    return (
      <BlueprintShell>
        <div className="border-b border-[#222225] bg-[#111113] px-4 py-4">
          <h1 className="font-mono text-2xl font-bold tracking-tight text-[#FAFAFA]">数据集 Datasets</h1>
          <p className="mt-1 text-xs leading-5 text-[#A1A1AA]">Manage training datasets — s3:// manifest + JSONL/CSV/Parquet.</p>
        </div>
        <div className="border border-dashed border-[#222225] bg-[#000] p-8 text-center">
          <p className="font-mono text-sm font-medium text-[#FAFAFA]">No organization selected</p>
          <p className="mt-1 font-mono text-xs leading-5 text-[#A1A1AA]">
            Select an org to list and create datasets — every request is scoped by <span className="font-mono text-xs text-[#FAFAFA]">?orgId=</span>.
          </p>
          <a
            href="/"
            className="mt-4 inline-flex min-h-9 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none"
          >
            Select org
          </a>
        </div>
      </BlueprintShell>
    )
  }

  const datasets = (list.data as unknown as Dataset[] | undefined) ?? []
  const count = datasets.length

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
  const isFetching = list.isFetching

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* header — title + count + live indicator reserved without shift */}
        <div className="flex items-center justify-between gap-4 border-b border-[#222225] bg-[#111113] px-4 py-4">
          <div className="min-w-0 space-y-1">
            <h1 className="font-mono text-2xl font-bold tracking-tight text-[#FAFAFA]">数据集 Datasets</h1>
            <p className="max-w-[65ch] text-xs leading-5 text-[#A1A1AA]">
              Manage training datasets — s3:// manifest + JSONL/CSV/Parquet, then reference the id when submitting a training job.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-[#222225] bg-[#111113] px-2.5 py-0.5 font-mono text-xs tabular-nums text-[#FAFAFA]">
              {count}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs tabular-nums text-[#A1A1AA]">
              <span
                aria-hidden="true"
                className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isFetching ? 'bg-[#6366F1] motion-safe:animate-pulse' : 'bg-[#222225]'}`}
              />
              <span className="min-w-[3ch] text-center">{isFetching ? 'Live' : 'Idle'}</span>
            </span>
            <span className="sr-only" aria-live="polite" aria-atomic="true">
              {isFetching ? 'Refreshing datasets' : 'Datasets idle'}
            </span>
          </div>
        </div>

        {/* create form — blueprint cell */}
        <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="space-y-3">
              <div>
                <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-[#FAFAFA]">Create dataset</h2>
                <p className="mt-1 text-xs leading-4 text-[#A1A1AA]">Create a new dataset for training. Provide s3:// manifest, choose format, server validates and counts rows.</p>
              </div>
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
                      className="focus-visible:ring-[#6366F1]"
                    />
                    {nameErr && (
                      <p id="ds-name-err" role="alert" className="font-mono text-xs text-[#ef4444]">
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
                      className="font-mono text-xs focus-visible:ring-[#6366F1]"
                      aria-invalid={!!sourceErr}
                      aria-describedby={sourceErr ? 'ds-source-err' : 'ds-source-help'}
                    />
                    {sourceErr ? (
                      <p id="ds-source-err" role="alert" className="font-mono text-xs text-[#ef4444]">
                        {sourceErr}
                      </p>
                    ) : (
                      <p id="ds-source-help" className="font-mono text-[12px] leading-4 text-[#A1A1AA]">
                        s3://bucket/datasets/my-ds/manifest.json — JSONL with input/output fields. Auto: s3://manual/&lt;name&gt;/manifest.json if empty
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ds-format">Format</Label>
                    <Select id="ds-format" value={format} onChange={(e) => setFormat(e.target.value as Dataset['format'])} className="focus-visible:ring-[#6366F1]">
                      <option value="jsonl">jsonl</option>
                      <option value="csv">csv</option>
                      <option value="parquet">parquet</option>
                      <option value="hf_dataset">hf_dataset</option>
                    </Select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 rounded-none border border-[#222225] bg-[#111113] p-2.5 font-mono text-xs leading-5 text-[#A1A1AA]">
                  <span>schema: {'{input:text, output:text}'}</span>
                  <span aria-hidden="true" className="text-[#A1A1AA]">
                    ·
                  </span>
                  <span>rowCount: 100 (default, server counts if empty)</span>
                  <Badge variant="outline" className="ml-auto font-mono text-[12px] tabular-nums">
                    Default
                  </Badge>
                </div>
                <div className="flex items-center gap-3">
                  <Button type="submit" loading={create.isPending} className="rounded-full focus-visible:ring-[#6366F1]">
                    Create
                  </Button>
                  {create.isPending ? (
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#A1A1AA]" aria-live="polite">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#A1A1AA] border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
                      Creating…
                    </span>
                  ) : null}
                </div>
              </form>
              {err && (
                <div role="alert" className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">
                  <span className="font-mono text-xs break-all">{err}</span>
                </div>
              )}
              {ok && <div className="rounded-none border border-[#222225] bg-[#111113] p-3 text-sm text-[#FAFAFA]">{ok}</div>}
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>

        {/* search / filter — blueprint cell with hairline */}
        <div className="border-y border-[#222225] bg-[#111113] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Search name or id…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-8 w-48 font-mono text-xs focus-visible:ring-[#6366F1]"
              aria-label="Search datasets"
            />
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setFormatFilter('all')}
                className={`inline-flex h-7 items-center rounded-full border px-3 font-mono text-xs tabular-nums transition-colors duration-fast motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${formatFilter === 'all' ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#000]' : 'border-[#222225] bg-[#111113] text-[#FAFAFA] hover:bg-[#0a0a0a]'}`}
                aria-pressed={formatFilter === 'all'}
              >
                All
              </button>
              {formats.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormatFilter(f)}
                  className={`inline-flex h-7 items-center rounded-full border px-3 font-mono text-xs tabular-nums transition-colors duration-fast motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${formatFilter === f ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#000]' : 'border-[#222225] bg-[#111113] text-[#FAFAFA] hover:bg-[#0a0a0a]'}`}
                  aria-pressed={formatFilter === f}
                >
                  {f}
                </button>
              ))}
            </div>
            <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-xs text-[#A1A1AA]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#222225]" aria-hidden="true" />
              {filteredDatasets.length} / {count}
            </span>
          </div>
        </div>

        {/* list — blueprint grid with PricingRow/NumberedRow density */}
        {list.isLoading ? (
          <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
            {[0, 1, 2].map((i) => (
              <BlueprintGridCell key={i} className="bg-[#111113] p-4">
                <div className="flex items-center gap-4">
                  <span className="h-4 w-8 shrink-0 animate-pulse rounded-full bg-[#111113] motion-reduce:animate-none" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-32 animate-pulse rounded-none bg-[#111113] motion-reduce:animate-none" />
                    <div className="h-3 w-48 animate-pulse rounded-none bg-[#111113] motion-reduce:animate-none" />
                  </div>
                </div>
              </BlueprintGridCell>
            ))}
          </BlueprintGrid>
        ) : list.isError ? (
          <div className="border border-dashed border-[#222225] bg-[#000] p-6 text-center">
            <p className="font-mono text-sm font-medium text-[#FAFAFA]">Failed to load datasets</p>
            <p className="mt-1 font-mono text-xs leading-5 text-[#A1A1AA]">
              The dataset catalog could not be fetched. Check org scope and retry — every request is scoped by ?orgId.
            </p>
            <p className="mt-1 font-mono text-xs break-all text-[#A1A1AA]">
              {list.error instanceof ApiError ? `${list.error.code}: ${list.error.message}` : list.error instanceof Error ? list.error.message : 'Failed to load datasets'}
            </p>
            <button
              type="button"
              onClick={() => list.refetch()}
              className="mt-3 inline-flex min-h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none"
            >
              Retry
            </button>
          </div>
        ) : datasets.length === 0 ? (
          <div className="border border-dashed border-[#222225] bg-[#000] p-8 text-center">
            <p className="font-mono text-sm font-medium text-[#FAFAFA]">暂无数据集 · No datasets yet</p>
            <p className="mt-1 max-w-[60ch] mx-auto text-xs leading-5 text-[#A1A1AA]">
              Create a JSONL / CSV / Parquet dataset (s3:// path + manifest), then reference its id when submitting a training job. Schema is fixed to input/output text — rowCount defaults to 100 and is validated by the server.
            </p>
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('ds-name') as HTMLInputElement | null
                el?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                window.setTimeout(() => el?.focus(), 250)
              }}
              className="mt-4 inline-flex min-h-9 items-center rounded-full bg-[#FAFAFA] px-5 text-xs font-medium tabular-nums text-[#000] hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none"
            >
              创建首个数据集 · Create first dataset
            </button>
          </div>
        ) : filteredDatasets.length === 0 ? (
          <div className="border border-dashed border-[#222225] bg-[#000] p-6 text-center">
            <p className="font-mono text-sm font-medium text-[#FAFAFA]">无匹配结果 · No matches</p>
            <p className="mt-1 text-xs leading-5 text-[#A1A1AA]">No datasets match the current search or format filter. Try another keyword or clear filters.</p>
            <button
              type="button"
              onClick={() => {
                setQ('')
                setFormatFilter('all')
              }}
              className="mt-3 inline-flex min-h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none"
            >
              清除筛选 · Clear filters
            </button>
          </div>
        ) : (
          <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
            {filteredDatasets.map((d, idx) => {
              const dr = d as unknown as Record<string, unknown>
              const idStr = String(dr.id ?? '—')
              const manifestStr = String(dr.manifestUri ?? '—')
              const nameStr = String(dr.name ?? idStr)
              const formatStr = String(dr.format ?? '—')
              const rowCount = dr.rowCount as number | undefined
              const rowsLabel = rowCount != null ? `${typeof rowCount === 'number' ? rowCount.toLocaleString() : String(rowCount)} rows` : '—'
              const num = String(idx + 1).padStart(2, '0')
              return (
                <NumberedRow
                  key={String(dr.id ?? dr.name ?? idStr)}
                  num={num}
                  title={nameStr}
                  description={`${formatStr} · ${rowsLabel}`}
                  href={`/training?datasetId=${encodeURIComponent(idStr)}`}
                >
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="font-mono text-xs tabular-nums">
                      {formatStr}
                    </Badge>
                    <span className="font-mono text-xs tabular-nums text-[#A1A1AA]">{rowsLabel}</span>
                    <span aria-hidden="true" className="text-[#A1A1AA]">
                      ·
                    </span>
                    <span className="max-w-[28ch] truncate font-mono text-xs text-[#A1A1AA]" title={manifestStr}>
                      manifest {manifestStr}
                    </span>
                    <IconButton
                      aria-label={`Copy manifest ${manifestStr}`}
                      title={manifestStr}
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 shrink-0 focus-visible:ring-[#6366F1]"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        void navigator.clipboard.writeText(manifestStr).catch(() => {})
                      }}
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    </IconButton>
                    <a
                      href={`/training?datasetId=${encodeURIComponent(idStr)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex h-7 items-center rounded-full border border-[#222225] bg-[#111113] px-3 font-mono text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none"
                    >
                      Use in Training →
                    </a>
                  </span>
                </NumberedRow>
              )
            })}
          </BlueprintGrid>
        )}
      </div>
    </BlueprintShell>
  )
}
