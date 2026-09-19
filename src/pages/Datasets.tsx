import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { datasetsKeys, fetchDatasets, createDataset } from '@/lib/resources/datasets'
import { uploadBlob, UploadError } from '@/lib/upload'
import { MAX_UPLOAD_BYTES } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { CopyableId } from '@/components/CopyableId'
import { AlertCircle } from '@/components/ui/icon'
import { useToast } from '@/components/ui/toast'
import { PageHeader } from '@/components/PageHeader'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell, NumberedRow } from '@/components/blueprint'
import { motionSafeScrollBehavior } from '@/lib/motion'
import type { Dataset } from '@/types/api'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'

export function Datasets() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [source, setSource] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploadPct, setUploadPct] = useState<number | null>(null)
  const [uploadPhase, setUploadPhase] = useState<'hashing' | 'uploading'>('hashing')
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const uploadAbortRef = useRef<AbortController | null>(null)
  const [format, setFormat] = useState<Dataset['format']>('jsonl')
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [nameErr, setNameErr] = useState<string | null>(null)
  const [sourceErr, setSourceErr] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [formatFilter, setFormatFilter] = useState<Dataset['format'] | 'all'>('all')

  const list = useOrgQuery(datasetsKeys.list, (orgId) => fetchDatasets(orgId))

  const create = useOrgMutation(
    async (orgId) => {
      let manifestUri = source.trim() || `s3://manual/${name || 'dataset'}/manifest.json`
      if (file) {
        // 与模型上传同一 wire contract（§7.1）：sha256 内容寻址 blob。
        // manifestUri 记为存储 key blobs/{sha256} —— 后端训练/eval 直接以它
        // getFile，不是 s3:// 外部地址。
        const controller = new AbortController()
        uploadAbortRef.current = controller
        setUploadPct(0)
        setUploadPhase('hashing')
        try {
          const { sha256 } = await uploadBlob(file, orgId, {
            signal: controller.signal,
            onProgress: (p) => {
              setUploadPhase(p.phase)
              setUploadPct(Math.round(p.pct))
            },
          })
          manifestUri = `blobs/${sha256}`
        } finally {
          uploadAbortRef.current = null
          setUploadPct(null)
        }
      }
      return createDataset(orgId, {
        name,
        format,
        schema: { fields: { input: 'text', output: 'text' } },
        rowCount: 100,
        manifestUri,
      })
    },
    {
      onSuccess: () => {
        const createdName = name.trim()
        setErr(null)
        setOk(t('datasets.form.createSuccess'))
        setName('')
        setSource('')
        setFile(null)
        setUploadPct(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
        setNameErr(null)
        setSourceErr(null)
        void qc.invalidateQueries({ queryKey: datasetsKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('datasets.form.createSuccess'), description: createdName })
      },
      onError: (e) => {
        setOk(null)
        setUploadPct(null)
        if (e instanceof DOMException && e.name === 'AbortError') {
          setErr(null)
          setOk(t('datasets.form.uploadCancelled'))
          return
        }
        const msg =
          e instanceof UploadError && e.code === 'FILE_TOO_LARGE'
            ? t('datasets.form.fileTooLarge', { limit: Math.round(MAX_UPLOAD_BYTES / 1024 ** 3) })
            : formatApiError(e, t('datasets.form.createFailedDesc'))
        setErr(msg)
        toast({ variant: 'error', title: t('datasets.form.createFailed'), description: msg })
      },
    },
  )

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErr(null)
    setOk(null)
    const nErr = !name.trim() ? t('datasets.form.nameRequired') : null
    const s = file ? '' : source.trim()
    const sErr = !file && s && !s.startsWith('s3://') ? t('datasets.form.sourceMustS3') : null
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
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="datasets.title"
            descriptionKey="datasets.headerDesc"
          />
        </div>
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
          <p className="font-mono text-sm font-medium text-enterprise-text">{t('datasets.noOrgTitle')}</p>
          <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">{t('datasets.noOrgDesc')}</p>
          <a
            href="/"
            className="mt-4 inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
          >{t('datasets.selectOrg')}</a>
        </div>
      </BlueprintShell>
    )
  }

  const datasets = list.data ?? []
  const count = datasets.length

  const filteredDatasets = [...datasets]
    .filter((d) => {
      const byFormat = formatFilter === 'all' ? true : String(d.format) === formatFilter
      if (!byFormat) return false
      if (!q.trim()) return true
      const needle = q.trim().toLowerCase()
      const nameStr = String(d.name ?? '').toLowerCase()
      const idStr = String(d.id ?? '').toLowerCase()
      return nameStr.includes(needle) || idStr.includes(needle)
    })
    .sort((a, b) => {
      const at = a.createdAt ? new Date(String(a.createdAt)).getTime() : 0
      const bt = b.createdAt ? new Date(String(b.createdAt)).getTime() : 0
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
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="datasets.title"
            descriptionKey="datasets.headerDescLong"
            actions={
              <>
                <span className="inline-flex items-center rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-0.5 font-mono text-xs tabular-nums text-enterprise-text">
                  {formatCount(count, locale)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 font-mono text-xs tabular-nums text-enterprise-muted">
                  <span
                    aria-hidden="true"
                    className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isFetching ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-border'}`}
                  />
                  <span className="min-w-[3ch] text-center">{isFetching ? t('datasets.live') : t('datasets.idle')}</span>
                </span>
                <span className="sr-only" aria-live="polite" aria-atomic="true">
                  {isFetching ? t('datasets.refreshing') : t('datasets.datasetsIdle')}
                </span>
              </>
            }
          />
        </div>

        {/* create form — blueprint cell */}
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-3">
              <div>
                <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-enterprise-text">{t('datasets.create.title')}</h2>
                <p className="mt-1 text-xs leading-4 text-enterprise-muted">{t('datasets.form.desc')}</p>
              </div>
              <form onSubmit={handleSubmit} noValidate className="space-y-3">
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="space-y-1.5 md:col-span-3">
                    <Label htmlFor="ds-name">{t('datasets.form.nameLabel')}</Label>
                    <Input
                      id="ds-name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value)
                        if (nameErr) setNameErr(null)
                      }}
                      onBlur={() => setNameErr(!name.trim() ? t('datasets.form.nameRequired') : null)}
                      placeholder={t('datasets.form.namePlaceholder')}
                      aria-invalid={!!nameErr}
                      aria-describedby={nameErr ? 'ds-name-err' : undefined}
                      className={nameErr ? 'border-enterprise-danger focus-visible:ring-enterprise-danger' : 'focus-visible:ring-enterprise-indigo'}
                    />
                    {nameErr && (
                      <p id="ds-name-err" role="alert" className="inline-flex items-center gap-1 font-mono text-xs text-enterprise-danger">
                        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {nameErr}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5 md:col-span-3">
                    <Label htmlFor="ds-file">{t('datasets.form.uploadLabel')}</Label>
                    <Input
                      ref={fileInputRef}
                      id="ds-file"
                      type="file"
                      aria-describedby="ds-file-help"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null
                        setFile(f)
                        if (f) setSource('')
                        if (sourceErr) setSourceErr(null)
                      }}
                      className="font-mono text-xs"
                    />
                    <p id="ds-file-help" className="font-mono text-[12px] leading-4 text-enterprise-muted">
                      {t('datasets.form.uploadHelp')}
                    </p>
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <Label htmlFor="ds-source">
                      {t('datasets.form.sourceLabel')}
                      <span className="ml-1 font-normal text-enterprise-subtle">· {t('common.optional')}</span>
                    </Label>
                    <Input
                      id="ds-source"
                      value={source}
                      disabled={!!file}
                      onChange={(e) => {
                        setSource(e.target.value)
                        if (file) {
                          setFile(null)
                          if (fileInputRef.current) fileInputRef.current.value = ''
                        }
                        if (sourceErr) setSourceErr(null)
                      }}
                      onBlur={() => {
                        const s = source.trim()
                        setSourceErr(s && !s.startsWith('s3://') ? t('datasets.form.sourceMustS3') : null)
                      }}
                      placeholder={t('datasets.form.sourcePlaceholder')}
                      className={`font-mono text-xs ${sourceErr ? 'border-enterprise-danger focus-visible:ring-enterprise-danger' : 'focus-visible:ring-enterprise-indigo'}`}
                      aria-invalid={!!sourceErr}
                      aria-describedby={sourceErr ? 'ds-source-err' : 'ds-source-help'}
                    />
                    {sourceErr ? (
                      <p id="ds-source-err" role="alert" className="inline-flex items-center gap-1 font-mono text-xs text-enterprise-danger">
                        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {sourceErr}
                      </p>
                    ) : (
                      <p id="ds-source-help" className="font-mono text-[12px] leading-4 text-enterprise-muted">
                        {t('datasets.form.sourceHelp')}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5 md:col-span-1">
                    <Label htmlFor="ds-format">{t('datasets.form.formatLabel')}</Label>
                    <Select id="ds-format" value={format} onChange={(e) => setFormat(e.target.value as Dataset['format'])} className="focus-visible:ring-enterprise-indigo">
                      <option value="jsonl">jsonl</option>
                      <option value="csv">csv</option>
                      <option value="parquet">parquet</option>
                      <option value="hf_dataset">hf_dataset</option>
                    </Select>
                  </div>
                </div>
                {/* 固定字段说明 — 无边框普通说明文字，避免被误认为可输入框 */}
                <p className="flex flex-wrap items-center gap-1.5 font-mono text-xs leading-5 text-enterprise-subtle">
                  <span>{t('datasets.form.schema')}</span>
                  <span aria-hidden="true" className="text-enterprise-dim">·</span>
                  <span>{t('datasets.form.rowCount')}</span>
                  <Badge variant="outline" className="font-mono text-xs tabular-nums">{t('datasets.form.defaultBadge')}</Badge>
                </p>
                <div className="flex items-center gap-3">
                  <Button type="submit" loading={create.isPending} className="rounded-full focus-visible:ring-enterprise-indigo">{t('datasets.form.createButton')}</Button>
                  {create.isPending ? (
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-enterprise-muted" aria-live="polite">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-enterprise-muted border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
                      {uploadPct != null
                        ? `${t(uploadPhase === 'hashing' ? 'datasets.form.hashing' : 'datasets.form.uploading')} ${uploadPct}%`
                        : t('datasets.form.creating')}
                    </span>
                  ) : null}
                  {uploadPct != null ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 rounded-full px-3 font-mono text-xs"
                      onClick={() => uploadAbortRef.current?.abort()}
                    >
                      {t('common.cancel')}
                    </Button>
                  ) : null}
                </div>
              </form>
              {err && (
                <div role="alert" className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs text-enterprise-danger">
                  <span className="font-mono text-xs break-all">{err}</span>
                </div>
              )}
              {ok && <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-sm text-enterprise-text">{ok}</div>}
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>

        {/* search / filter — blueprint cell with hairline */}
        <div className="border-y border-enterprise-border bg-enterprise-surface px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder={t('datasets.search.placeholder')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-8 w-48 font-mono text-xs focus-visible:ring-enterprise-indigo"
              aria-label={t('datasets.search.ariaLabel')}
            />
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setFormatFilter('all')}
                className={`inline-flex h-7 items-center rounded-full border px-3 font-mono text-xs tabular-nums transition-colors duration-fast motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${formatFilter === 'all' ? 'border-[#FAFAFA] bg-enterprise-inverse text-enterprise-on-inverse' : 'border-enterprise-border bg-enterprise-surface text-enterprise-text hover:bg-enterprise-raised'}`}
                aria-pressed={formatFilter === 'all'}
              >{t('datasets.filter.all')}</button>
              {formats.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormatFilter(f)}
                  className={`inline-flex h-7 items-center rounded-full border px-3 font-mono text-xs tabular-nums transition-colors duration-fast motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${formatFilter === f ? 'border-[#FAFAFA] bg-enterprise-inverse text-enterprise-on-inverse' : 'border-enterprise-border bg-enterprise-surface text-enterprise-text hover:bg-enterprise-raised'}`}
                  aria-pressed={formatFilter === f}
                >
                  {f}
                </button>
              ))}
            </div>
            <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-xs text-enterprise-muted">
              <span className="h-2 w-2 shrink-0 rounded-full bg-enterprise-border" aria-hidden="true" />
              {formatCount(filteredDatasets.length, locale)} / {formatCount(count, locale)}
            </span>
          </div>
        </div>

        {/* list — blueprint grid with PricingRow/NumberedRow density */}
        {list.isLoading ? (
          <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
            {[0, 1, 2].map((i) => (
              <BlueprintGridCell key={i} className="bg-enterprise-surface p-4">
                <div className="flex items-center gap-4">
                  <Skeleton variant="shimmer" className="h-4 w-8 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton variant="shimmer" className="h-3 w-32" />
                    <Skeleton variant="shimmer" className="h-3 w-48" />
                  </div>
                </div>
              </BlueprintGridCell>
            ))}
          </BlueprintGrid>
        ) : list.isError ? (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
            <p className="font-mono text-sm font-medium text-enterprise-text">{t('datasets.loadFailed.title')}</p>
            <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">
              {t('datasets.loadFailed.desc')}
            </p>
            <p className="mt-1 font-mono text-xs break-all text-enterprise-muted">
              {formatApiError(list.error, t('datasets.loadFailed.title'))}
            </p>
            <button
              type="button"
              onClick={() => list.refetch()}
              className="mt-3 inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
            >{t('common.retry')}</button>
          </div>
        ) : datasets.length === 0 ? (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
            <p className="font-mono text-sm font-medium text-enterprise-text">{t('datasets.empty.noDatasets')}</p>
            <p className="mt-1 max-w-[60ch] mx-auto text-xs leading-5 text-enterprise-muted">
              {t('datasets.empty.desc')}
            </p>
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('ds-name') as HTMLInputElement | null
                el?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                window.setTimeout(() => el?.focus(), 250)
              }}
              className="mt-4 inline-flex min-h-9 items-center rounded-full bg-enterprise-inverse px-5 text-xs font-medium tabular-nums text-enterprise-on-inverse hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
            >
              {t('datasets.empty.createFirst')}
            </button>
          </div>
        ) : filteredDatasets.length === 0 ? (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
            <p className="font-mono text-sm font-medium text-enterprise-text">{t('datasets.empty.noMatches')}</p>
            <p className="mt-1 text-xs leading-5 text-enterprise-muted">{t('datasets.noMatchDesc')}</p>
            <button
              type="button"
              onClick={() => {
                setQ('')
                setFormatFilter('all')
              }}
              className="mt-3 inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
            >
              {t('datasets.empty.clearFilters')}
            </button>
          </div>
        ) : (
          <BlueprintGrid cols={1} className="gap-px bg-enterprise-border motion-list">
            {filteredDatasets.map((d, idx) => {
              const idStr = String(d.id ?? '—')
              const manifestStr = String(d.manifestUri ?? '—')
              const nameStr = String(d.name ?? idStr)
              const formatStr = String(d.format ?? '—')
              const rowCount = d.rowCount
              const rowsLabel = rowCount != null ? (t('datasets.rows', { count: typeof rowCount === 'number' ? formatCount(rowCount, locale) : String(rowCount) }) as string) : '—'
              const num = String(idx + 1).padStart(2, '0')
              return (
                <NumberedRow
                  key={String(d.id ?? d.name ?? idStr)}
                  num={num}
                  title={nameStr}
                  description={`${formatStr} · ${rowsLabel}`}
                  href={`/training?datasetId=${encodeURIComponent(idStr)}`}
                >
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="font-mono text-xs tabular-nums">
                      {formatStr}
                    </Badge>
                    <span className="font-mono text-xs tabular-nums text-enterprise-muted">{rowsLabel}</span>
                    <span aria-hidden="true" className="text-enterprise-muted">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-enterprise-muted">
                      <span className="shrink-0">{t('datasets.manifest')}</span>
                      <CopyableId value={manifestStr} len={60} monoClassName="max-w-[28ch] truncate" className="max-w-[28ch] truncate" />
                    </span>
                    <span className="inline-flex items-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 py-1 font-mono text-xs text-enterprise-muted group-hover:border-enterprise-dim group-hover:text-enterprise-text" aria-hidden="true">
                      {t('datasets.useInTraining')}
                    </span>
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
