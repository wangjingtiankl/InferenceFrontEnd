import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { datasetsKeys, fetchDatasets, createDataset, deleteDataset } from '@/lib/resources/datasets'
import { uploadBlob, UploadError } from '@/lib/upload'
import { MAX_UPLOAD_BYTES } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { DataToolbar } from '@/components/ui/data-toolbar'
import { ListSkeleton, ListError, EmptyState } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'
import { AlertCircle, ChevronDown, Trash2, UploadCloud } from 'lucide-react'
import { useToast } from '@/components/ui/toast'
import { PageHeader } from '@/components/PageHeader'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { ConfirmDialog, CONFIRM_TOKEN } from '@/components/ui/confirm-dialog'
import { ProjectSelect } from '@/components/ProjectSelect'
import { fetchProjects, projectsKeys } from '@/lib/resources/projects'
import { motionSafeScrollBehavior } from '@/lib/motion'
import type { Dataset } from '@/types/api'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { formatDateLocale } from '@/lib/unwrap'
import { useOpenOn } from '@/lib/use-open-on'
import { countFileRows } from '@/lib/dataset-rows'
import { hashBlobSha256 } from '@/lib/hash'
import { DatasetFilePreview } from './datasets/DatasetFilePreview'
import { PrepareJsonl } from './datasets/PrepareJsonl'
import { trainingKeys, fetchTrainingJobs } from '@/lib/resources/training'
import { evalsKeys, fetchEvalRuns } from '@/lib/resources/evals'

export function Datasets() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'datasets.noOrgTitle', descKey: 'datasets.noOrgDesc', illustration: 'datasets' })
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [name, setName] = useState('')
  const [source, setSource] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)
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
  const [formOpen, setFormOpen] = useState(() => Boolean(searchParams.get('new')))
  const [projectId, setProjectId] = useState(() => searchParams.get('projectId') ?? '')
  const [dupWarning, setDupWarning] = useState<string | null>(null)
  const dupConfirmedRef = useRef('')
  const dupAlertRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (dupWarning) dupAlertRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [dupWarning])
  const [deleteTarget, setDeleteTarget] = useState<Dataset | null>(null)
  const [sampleInvalid, setSampleInvalid] = useState(false)
  const handleSampleInvalidChange = useCallback((invalid: boolean) => setSampleInvalid(invalid), [])

  useEffect(() => {
    if (searchParams.get('new')) {
      // oxlint-disable-next-line react/set-state-in-effect -- syncing URL query param
      setFormOpen(true)
    }
    const pid = searchParams.get('projectId')
    if (pid) setProjectId(pid)
  }, [searchParams])

  const projectsQ = useOrgQuery(projectsKeys.list, (orgId) => fetchProjects(orgId))
  useEffect(() => {
    if (projectsQ.isSuccess && projectId && !projectsQ.data.some((p) => p.id === projectId)) {
      // oxlint-disable-next-line react/set-state-in-effect -- dropping a project outside the active org
      setProjectId('')
    }
  }, [projectsQ.isSuccess, projectsQ.data, projectId])

  const prevOrgRef = useRef<string | null>(activeOrgId)
  useEffect(() => {
    if (prevOrgRef.current !== null && prevOrgRef.current !== activeOrgId) {
      prevOrgRef.current = activeOrgId
      // oxlint-disable-next-line react/set-state-in-effect -- org switch invalidates the project selection
      setProjectId('')
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        next.delete('projectId')
        return next
      }, { replace: true })
    } else if (prevOrgRef.current === null) {
      prevOrgRef.current = activeOrgId
    }
  }, [activeOrgId, setSearchParams])

  const list = useOrgQuery(datasetsKeys.list, (orgId) => fetchDatasets(orgId))
  const jobs = useOrgQuery(trainingKeys.jobs, id => fetchTrainingJobs(id))
  const runs = useOrgQuery(evalsKeys.runs, id => fetchEvalRuns(id))
  const history = useMemo(() => {
    const groups = new Map<string, { training: typeof training; evaluation: typeof evaluation }>()
    const training = jobs.data?.jobs ?? []
    const evaluation = runs.data?.runs ?? []
    function group(id: string) {
      let item = groups.get(id)
      if (!item) {
        item = { training: [], evaluation: [] }
        groups.set(id, item)
      }
      return item
    }
    for (const job of training) group(job.datasetId).training.push(job)
    for (const run of evaluation) group(run.datasetId).evaluation.push(run)
    return groups
  }, [jobs.data, runs.data])
  const [fileVersion, setFileVersion] = useState(0)

  const listEmpty = list.isSuccess && (list.data?.datasets.length ?? 0) === 0
  useOpenOn(listEmpty, () => setFormOpen(true))

  const pickLocalFile = (f: File | null) => {
    setDupWarning(null)
    setFile(f)
    setFileVersion(n => n + 1)
    setSampleInvalid(!!f)
    if (f) {
      setSource('')
      if (!name.trim()) setName(f.name.replace(/\.[^.]+$/, ''))
      const lower = f.name.toLowerCase()
      if (lower.endsWith('.jsonl')) setFormat('jsonl')
      else if (lower.endsWith('.csv')) setFormat('csv')
      else if (lower.endsWith('.parquet')) setFormat('parquet')
    }
    if (sourceErr) setSourceErr(null)
  }

  const create = useOrgMutation(
    async (orgId) => {
      let manifestUri = source.trim() || `s3://manual/${name || 'dataset'}/manifest.json`
      if (file) {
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
        rowCount: file ? await countFileRows(file, format) : 0,
        manifestUri,
        ...(projectId ? { projectId } : {}),
      })
    },
    {
      onSuccess: () => {
        dupConfirmedRef.current = ''
        const createdName = name.trim()
        setErr(null)
        setOk(t('datasets.form.createSuccess'))
        setFormOpen(false)
        setName('')
        setSource('')
        setFile(null)
        setUploadPct(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
        setNameErr(null)
        setSourceErr(null)
        setProjectId('')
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

  const removeDataset = useOrgMutation<Dataset, void>((orgId, dataset) => deleteDataset(orgId, String(dataset.id)), {
    onSuccess: (_data, dataset) => {
      setDeleteTarget(null)
      void qc.invalidateQueries({ queryKey: datasetsKeys.all(activeOrgId) })
      toast({ variant: 'success', title: t('datasets.delete.success'),
        description: t('datasets.delete.successDesc', { name: String(dataset.name ?? dataset.id) }) })
    },
    onError: (e) => {
      setDeleteTarget(null)
      toast({ variant: 'error', title: t('datasets.delete.failed'), description: formatApiError(e, t('datasets.delete.failed')) })
    },
  })

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErr(null)
    setOk(null)
    const nErr = !name.trim() ? t('datasets.form.nameRequired') : null
    const s = file ? '' : source.trim()
    const sErr = !file
      ? !s
        ? t('datasets.form.sourceOrFileRequired')
        : !s.startsWith('s3://')
          ? t('datasets.form.sourceMustS3')
          : null
      : null
    if (file && sampleInvalid) {
      setErr(t('consoleUx.datasets.previewInvalidBlock'))
      document.getElementById('ds-file')?.focus()
      return
    }
    setNameErr(nErr)
    setSourceErr(sErr)
    if (nErr || sErr) {
      if (nErr) document.getElementById('ds-name')?.focus()
      else document.getElementById('ds-source')?.focus()
      return
    }
    const contentKey = file ? `blobs/${await hashBlobSha256(file)}` : s
    const fingerprint = `${name.trim()}|${projectId}|${contentKey}`
    if (contentKey && fingerprint !== dupConfirmedRef.current) {
      const duplicate = (list.data?.datasets ?? []).some((d) => {
        if (String(d.name ?? '') !== name.trim()) return false
        if (String(d.manifestUri ?? '') !== contentKey) return false
        const dp = (d as unknown as { projectId?: unknown }).projectId
        const scope = typeof dp === 'string' && dp ? dp : ''
        return scope === projectId
      })
      if (duplicate) {
        setDupWarning(fingerprint)
        return
      }
    }
    setDupWarning(null)
    create.mutate()
  }

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="datasets.title" descriptionKey="datasets.headerDesc" />
        </div>
        {orgGuard.node}
      </BlueprintShell>
    )
  }

  const datasets = list.data?.datasets ?? []
  const count = list.data?.total ?? datasets.length
  const hasActiveFilter = q.trim() !== '' || formatFilter !== 'all'
  const showDataToolbar = !(list.isSuccess && datasets.length === 0 && !hasActiveFilter)

  const filteredDatasets = [...datasets]
    .filter((d) => {
      const byFormat = formatFilter === 'all' ? true : String(d.format) === formatFilter
      if (!byFormat) return false
      if (!q.trim()) return true
      const needle = q.trim().toLowerCase()
      return String(d.name ?? '').toLowerCase().includes(needle) || String(d.id ?? '').toLowerCase().includes(needle)
    })
    .sort((a, b) => {
      const at = a.createdAt ? new Date(String(a.createdAt)).getTime() : 0
      const bt = b.createdAt ? new Date(String(b.createdAt)).getTime() : 0
      return (Number.isNaN(bt) ? 0 : bt) - (Number.isNaN(at) ? 0 : at)
    })

  const formats: Array<Dataset['format']> = ['jsonl', 'csv', 'parquet', 'hf_dataset']
  const isFetching = list.isFetching

  return (
    <BlueprintShell>
      <div className="space-y-0">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="datasets.title"
            descriptionKey="datasets.headerDescLong"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                  {list.isLoading ? t('common.loading') : list.isError ? '—' : t('datasets.count', { count: formatCount(count, locale) })}
                </Badge>
                <Button
                  type="button"
                  variant={formOpen ? 'secondary' : 'default'}
                  size="sm"
                  onClick={() => setFormOpen((v) => !v)}
                  aria-expanded={formOpen}
                  aria-controls="datasets-create-panel"
                  className="shrink-0 gap-1.5"
                >
                  {formOpen ? t('datasets.create.collapse') : t('datasets.create.title')}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </Button>
                <span className="sr-only" aria-live="polite" aria-atomic="true">
                  {isFetching ? t('datasets.refreshing') : t('datasets.datasetsIdle')}
                </span>
              </>
            }
          />
        </div>

        {formOpen ? (
          <BlueprintGrid id="datasets-create-panel" cols={1} className="gap-px bg-enterprise-border">
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <div className="space-y-3">
                <div>
                  <h2 className="text-sm font-semibold leading-none tracking-tight text-enterprise-text">{t('datasets.create.title')}</h2>
                  <p className="mt-1 text-xs leading-4 text-enterprise-muted">{t('datasets.form.desc')}</p>
                </div>
                <form id="ds-create-form" onSubmit={handleSubmit} noValidate className="space-y-3">
                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="space-y-1.5 md:col-span-3">
                      <Label htmlFor="ds-name">{t('datasets.form.nameLabel')}</Label>
                      <Input
                        id="ds-name"
                        value={name}
                        onChange={(e) => { setName(e.target.value); setDupWarning(null); if (nameErr) setNameErr(null) }}
                        onBlur={() => setNameErr(!name.trim() ? t('datasets.form.nameRequired') : null)}
                        placeholder={t('datasets.form.namePlaceholder')}
                        aria-invalid={!!nameErr}
                        aria-describedby={nameErr ? 'ds-name-err' : undefined}
                        className={nameErr ? 'border-enterprise-danger focus-visible:ring-enterprise-danger' : 'focus-visible:ring-enterprise-indigo'}
                      />
                      {nameErr && (
                        <p id="ds-name-err" role="alert" className="inline-flex items-center gap-1 text-xs text-enterprise-danger">
                          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {nameErr}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5 md:col-span-3">
                      <Label htmlFor="ds-file">{t('datasets.form.uploadLabel')}</Label>
                      <div
                        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={(e) => { e.preventDefault(); setDragOver(false); const dropped = e.dataTransfer.files?.[0] ?? null; if (dropped) pickLocalFile(dropped) }}
                        className={`rounded-card border border-dashed p-3 transition-colors ${dragOver ? 'border-enterprise-indigo bg-enterprise-indigo/5' : 'border-enterprise-border bg-enterprise-bg'}`}
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-enterprise-muted">
                          <UploadCloud className="h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                          <span>{file ? file.name : t('consoleUx.datasets.dropzoneHint')}</span>
                          <Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>{t('studio.chooseFile')}</Button>
                        </div>
                        <Input
                          ref={fileInputRef}
                          id="ds-file"
                          type="file"
                          tabIndex={-1}
                          aria-describedby="ds-file-help"
                          onChange={(e) => { pickLocalFile(e.target.files?.[0] ?? null); e.target.value = '' }}
                          className="sr-only"
                        />
                      </div>
                      <p id="ds-file-help" title={t('datasets.form.uploadHelpDetail')} className="text-[12px] leading-4 text-enterprise-muted">
                        {t('datasets.form.uploadHelp')}
                      </p>
                      {file && format === 'jsonl' && <PrepareJsonl key={fileVersion} file={file} apply={pickLocalFile} />}
                      <DatasetFilePreview key={`${fileVersion}:${format}`} file={file} format={format} onSampleInvalidChange={handleSampleInvalidChange} />
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor="ds-source">{t('datasets.form.sourceLabel')}</Label>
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
                        <p id="ds-source-err" role="alert" className="inline-flex items-center gap-1 text-xs text-enterprise-danger">
                          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {sourceErr}
                        </p>
                      ) : (
                        <p id="ds-source-help" className="text-[12px] leading-4 text-enterprise-muted">
                          {t('datasets.form.sourceHelp')}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5 md:col-span-1">
                      <Label htmlFor="ds-format">{t('datasets.form.formatLabel')}</Label>
                      <Select id="ds-format" value={format} onChange={(e) => { setSampleInvalid(!!file); setFormat(e.target.value as Dataset['format']) }} className="focus-visible:ring-enterprise-indigo">
                        <option value="jsonl">jsonl</option>
                        <option value="csv">csv</option>
                        <option value="parquet">parquet</option>
                        <option value="hf_dataset">hf_dataset</option>
                      </Select>
                    </div>
                    <div className="md:col-span-3">
                      <ProjectSelect id="ds-project" value={projectId} onChange={(v) => { setProjectId(v); setDupWarning(null) }} />
                    </div>
                  </div>
                  <p className="text-xs leading-5 text-enterprise-muted">{t('datasets.form.fixedFields')}</p>
                  <div className="flex items-center gap-3">
                    <Button type="submit" loading={create.isPending} disabled={!!file && sampleInvalid} className="rounded-full focus-visible:ring-enterprise-indigo">{t('datasets.form.createButton')}</Button>
                    {file && sampleInvalid ? (
                      <span className="inline-flex items-center gap-1 text-xs text-enterprise-danger">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {t('consoleUx.datasets.previewInvalidBlock')}
                      </span>
                    ) : null}
                    {create.isPending ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-enterprise-muted" aria-live="polite">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-enterprise-muted border-t-transparent motion-reduce:animate-none" aria-hidden="true" />
                        {uploadPct != null
                          ? <>{t(uploadPhase === 'hashing' ? 'datasets.form.hashing' : 'datasets.form.uploading')} <span className="font-mono">{uploadPct}%</span></>
                          : t('datasets.form.creating')}
                      </span>
                    ) : null}
                    {uploadPct != null ? (
                      <Button type="button" variant="outline" size="sm" className="h-7 rounded-full px-3 text-xs" onClick={() => uploadAbortRef.current?.abort()}>
                        {t('common.cancel')}
                      </Button>
                    ) : null}
                  </div>
                </form>
                {dupWarning && !create.isPending ? (
                  <div ref={dupAlertRef} role="alert" className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-sm text-enterprise-text">
                    <p className="font-medium">{t('datasets.form.dupTitle')}</p>
                    <p className="mt-1 text-xs leading-4 text-enterprise-muted">{t('datasets.form.dupDesc', { name: name.trim() })}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="rounded-full focus-visible:ring-enterprise-indigo"
                        onClick={() => {
                          dupConfirmedRef.current = dupWarning
                          setDupWarning(null)
                          const dupForm = document.getElementById('ds-create-form')
                          if (dupForm instanceof HTMLFormElement) dupForm.requestSubmit()
                        }}
                      >
                        {t('datasets.form.dupConfirm')}
                      </Button>
                      <Button type="button" variant="outline" size="sm" className="rounded-full px-3 text-xs" onClick={() => setDupWarning(null)}>
                        {t('datasets.form.dupCancel')}
                      </Button>
                    </div>
                  </div>
                ) : null}
                {err && <ListError message={err} />}
                {ok && <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-3 text-sm text-enterprise-text">{ok}</div>}
              </div>
            </BlueprintGridCell>
          </BlueprintGrid>
        ) : null}

        {showDataToolbar ? (
          <DataToolbar
            search={q}
            onSearchChange={setQ}
            searchPlaceholder={t('datasets.search.placeholder')}
            searchAriaLabel={t('datasets.search.ariaLabel')}
            activeFilter={formatFilter}
            onFilterChange={setFormatFilter}
            filters={[
              { value: 'all', label: t('datasets.filter.all') },
              ...formats.map((f) => ({ value: f, label: f })),
            ]}
            countLabel={`${formatCount(filteredDatasets.length, locale)} / ${formatCount(count, locale)}`}
          />
        ) : null}

        {list.isLoading ? (
          <ListSkeleton count={3} className="m-4" />
        ) : list.isError ? (
          <ListError message={formatApiError(list.error, t('datasets.loadFailed.title'))} onRetry={() => list.refetch()} className="m-4" />
        ) : datasets.length === 0 ? (
          <EmptyState
            illustration="datasets"
            title={t('datasets.empty.noDatasets')}
            description={t('datasets.empty.desc')}
            className="m-4"
            action={
              <Button
                type="button"
                className="min-h-11 rounded-full px-5 text-sm font-medium"
                onClick={() => {
                  setFormOpen(true)
                  window.setTimeout(() => {
                    const el = document.getElementById('ds-name') as HTMLInputElement | null
                    el?.scrollIntoView({ behavior: motionSafeScrollBehavior(), block: 'center' })
                    el?.focus()
                  }, 60)
                }}
              >
                {t('datasets.empty.createFirst')}
              </Button>
            }
          />
        ) : filteredDatasets.length === 0 ? (
          <EmptyState
            variant="filtered"
            illustration="search"
            title={t('datasets.empty.noMatches')}
            description={t('datasets.noMatchDesc')}
            className="m-4"
            onClearFilters={() => {
              setQ('')
              setFormatFilter('all')
            }}
          />
        ) : (
          <BlueprintGrid cols={1} className="gap-px bg-enterprise-border motion-list">
            {filteredDatasets.map((d, idx) => {
              const idStr = String(d.id ?? '—')
              const manifestStr = String(d.manifestUri ?? '—')
              const nameStr = String(d.name ?? idStr)
              const formatStr = String(d.format ?? '—')
              const rowCount = d.rowCount
              const rowsLabel = rowCount != null ? (t('datasets.rows', { count: typeof rowCount === 'number' ? formatCount(rowCount, locale) : String(rowCount) }) as string) : '—'
              const { training = [], evaluation = [] } = history.get(idStr) ?? {}
              const dsProjectId = (d as unknown as { projectId?: unknown }).projectId
              const linkProjectParam = typeof dsProjectId === 'string' && dsProjectId ? `&projectId=${encodeURIComponent(dsProjectId)}` : ''
              const num = String(idx + 1).padStart(2, '0')
              return (
                <NumberedRow
                  key={String(d.id ?? d.name ?? idStr)}
                  num={num}
                  title={nameStr}
                  description={`${formatStr} · ${rowsLabel} · ${t('studio.uses', { jobs: jobs.isSuccess ? training.length : '—', runs: runs.isSuccess ? evaluation.length : '—' })}`}
                  href={`/training?datasetId=${encodeURIComponent(idStr)}${linkProjectParam}`}
                >
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 py-1 text-xs text-enterprise-muted group-hover:border-enterprise-dim group-hover:text-enterprise-text" aria-hidden="true">
                      {t('datasets.useInTraining')}
                    </span>
                    {formatStr === 'jsonl' ? (
                      <Link
                        to={`/eval?new=1&datasetId=${encodeURIComponent(idStr)}${linkProjectParam}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex h-7 items-center rounded-full border border-enterprise-indigo/40 bg-enterprise-indigo/10 px-3 text-xs font-medium text-enterprise-indigo hover:bg-enterprise-indigo/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                      >
                        {t('consoleUx.handoff.useInEval')}
                      </Link>
                    ) : null}
                  </span>
                  <details className="relative text-xs text-enterprise-muted">
                    <summary className="cursor-pointer p-2">{t('studio.history')}</summary>
                    <div className="grid max-h-64 gap-3 overflow-auto bg-enterprise-surface p-3">
                      {training.map(j => <Link key={j.id} to={`/training/${j.id}`} className="text-enterprise-indigo">{t('nav.tuning')} · {j.method} · {formatDateLocale(j.createdAt, locale)} ↗</Link>)}
                      {evaluation.map(r => <Link key={r.id} to={`/eval/${r.id}`} className="text-enterprise-indigo">{t('nav.eval')} · {r.scorer.type} · {formatDateLocale(r.createdAt, locale)} ↗</Link>)}
                      <span>{t('datasets.manifest')} <CopyableId value={manifestStr} len={12} monoClassName="max-w-[16ch] truncate" /></span>
                      <Button type="button" variant="destructive-outline" size="sm" className="gap-1.5"
                        aria-label={t('datasets.delete.button', { name: nameStr })} onClick={() => setDeleteTarget(d)}>
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />{t('datasets.delete.action')}
                      </Button>
                    </div>
                  </details>
                </NumberedRow>
              )
            })}
          </BlueprintGrid>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('datasets.delete.title')}
        description={t('datasets.delete.description', { name: deleteTarget ? String(deleteTarget.name ?? deleteTarget.id) : '' })}
        confirmText={t('datasets.delete.action')} cancelText={t('common.cancel')}
        variant="destructive" requirePhrase={CONFIRM_TOKEN.delete}
        loading={removeDataset.isPending} onConfirm={() => deleteTarget && removeDataset.mutate(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />
    </BlueprintShell>
  )
}
