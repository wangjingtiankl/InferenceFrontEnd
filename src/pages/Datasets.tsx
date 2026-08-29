import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { IconButton } from '@/components/ui/icon-button'
import { Copy } from '@/components/ui/icon'
import { useToast } from '@/components/ui/toast'
import { ListRow, ListSkeleton, ListEmpty, ListError } from '@/components/ui/list-row'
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
    queryFn: () =>
      apiFetch<{ datasets: Dataset[] }>('/datasets', { orgId: activeOrgId ?? undefined }).then((r) =>
        Array.isArray(r) ? (r as unknown as Dataset[]) : (r.datasets ?? []),
      ),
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

  if (!activeOrgId) return <div className="text-sm text-ink-muted">Select org.</div>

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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-2xl font-bold tracking-tight text-ink">数据集 Datasets</h1>
          <p className="text-xs text-ink-muted">Manage your training datasets.</p>
        </div>
        <Badge variant="outline" className="font-mono text-xs">
          {count}
        </Badge>
      </div>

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
                  <p id="ds-name-err" role="alert" className="font-mono text-xs text-destructive">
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
                  <p id="ds-source-err" role="alert" className="font-mono text-xs text-destructive">
                    {sourceErr}
                  </p>
                ) : (
                  <p id="ds-source-help" className="font-mono text-[10px] text-ink-muted">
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
            <div className="rounded-row bg-surface-sunken border border-line p-2.5 flex flex-wrap items-center gap-2 font-mono text-xs text-ink-muted">
              <span>schema: {'{input:text, output:text}'}</span>
              <span className="text-ink-muted" aria-hidden="true">·</span>
              <span>rowCount: 100 (default, server counts if empty)</span>
              <Badge variant="outline" className="ml-auto font-mono text-[10px]">
                Default
              </Badge>
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit" loading={create.isPending}>
                Create
              </Button>
            </div>
          </form>
          {err && (
            <div role="alert" className="rounded-row border border-destructive bg-surface p-3 text-sm text-ink">
              {err}
            </div>
          )}
          {ok && <div className="rounded-row border border-line bg-surface p-3 text-sm text-ink">{ok}</div>}
        </CardContent>
      </Card>

      {list.isLoading ? (
        <ListSkeleton count={3} />
      ) : list.isError ? (
        <ListError
          message={
            list.error instanceof ApiError
              ? `${list.error.code}: ${list.error.message}`
              : list.error instanceof Error
                ? list.error.message
                : 'Failed to load datasets'
          }
          onRetry={() => list.refetch()}
        />
      ) : datasets.length === 0 ? (
        <ListEmpty
          variant="empty"
          illustration="datasets"
          title="暂无数据集 · No datasets yet"
          description="创建一个 JSONL / CSV / Parquet 数据集（s3:// 路径 + manifest），随后即可在训练中直接引用。"
          action={
            <Button
              type="button"
              variant="default"
              className="min-h-11 rounded-control px-5 text-sm font-medium"
              onClick={() => {
                const el = document.getElementById('ds-name') as HTMLInputElement | null
                el?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                window.setTimeout(() => el?.focus(), 250)
              }}
            >
              创建首个数据集 · Create first dataset
            </Button>
          }
        />
      ) : (
        <div aria-live="polite" aria-atomic="false" className="space-y-3">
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
            <ListEmpty
              variant="filtered"
              illustration="search"
              title="无匹配结果 · No matches"
              description="当前筛选条件下没有数据集。尝试调整关键词或格式筛选，或清除筛选查看全部。"
              onClearFilters={() => {
                setQ('')
                setFormatFilter('all')
              }}
              clearLabel="清除筛选 · Clear filters"
            />
          ) : (
            <div className="grid gap-2 motion-list">
              {filteredDatasets.map((d) => {
                const dr = d as unknown as Record<string, unknown>
                const idStr = String(dr.id ?? '—')
                const manifestStr = String(dr.manifestUri ?? '—')
                const nameStr = String(dr.name ?? idStr)
                const formatStr = String(dr.format ?? '—')
                const rowCount = dr.rowCount as number | undefined
                return (
                  <ListRow
                    key={String(dr.id ?? dr.name ?? idStr)}
                    id={idStr}
                    title={nameStr}
                    badgeLabel={formatStr}
                    badgeVariant="outline"
                    primarySpec={rowCount != null ? `${typeof rowCount === 'number' ? rowCount.toLocaleString() : String(rowCount)} rows` : undefined}
                    createdAt={dr.createdAt}
                    href={`/training?datasetId=${encodeURIComponent(idStr)}`}
                    ariaLabel={`${nameStr} ${formatStr}`}
                    expandContent={
                      <div className="space-y-1 font-mono text-xs">
                        <div className="flex items-center gap-1 truncate" title={manifestStr}>
                          <span className="truncate">manifest {manifestStr}</span>
                          <IconButton
                            aria-label={`Copy manifest ${manifestStr}`}
                            title={manifestStr}
                            size="sm"
                            variant="ghost"
                            className="h-6 w-6 shrink-0"
                            onClick={(e) => {
                              e.stopPropagation()
                              void navigator.clipboard.writeText(manifestStr).catch(() => {})
                            }}
                          >
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          </IconButton>
                        </div>
                      </div>
                    }
                    action={
                      <a
                        href={`/training?datasetId=${encodeURIComponent(idStr)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex h-7 items-center justify-center rounded-card border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
                      >
                        Use in Training
                      </a>
                    }
                  />
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
