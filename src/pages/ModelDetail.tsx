import { useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { modelsKeys, fetchModel, fetchModelVersions, fetchModelVersion, createModelVersion } from '@/lib/resources/models'
import { pinVersion } from '@/lib/resources/hubImport'
import { uploadBlob, UploadError } from '@/lib/upload'
import { MAX_UPLOAD_BYTES } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Loader2, X, ChevronDown, ChevronRight } from '@/components/ui/icon'
import { Input, Label } from '@/components/ui/input'
import { Badge, stateBadge, type BadgeVariant } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell } from '@/components/blueprint'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { AnnouncementPill } from '@/components/blueprint/AnnouncementPill'
import { JsonViewer } from '@/components/JsonViewer'
import { ServerlessEstimatePanel } from '@/components/ServerlessEstimatePanel'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/components/ui/toast'
import { formatDateLocale, formatDateTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import type { TFunction } from 'i18next'
import type { Model, ModelVersion, DetectionResult } from '@/types/api'

export function ModelDetail() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { modelId } = useParams<{ modelId: string }>()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()

  const [files, setFiles] = useState<File[]>([])
  const [manifestUri, setManifestUri] = useState('')
  const [tag, setTag] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [createdVersionId, setCreatedVersionId] = useState<string | null>(null)
  const [tagFilter, setTagFilter] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [uploadPct, setUploadPct] = useState<number | null>(null)
  const [hubHintDismissed, setHubHintDismissed] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const uploadAbortRef = useRef<AbortController | null>(null)

  const modelQ = useOrgQuery(
    modelsKeys.detail(modelId ?? ''),
    (orgId) => fetchModel(orgId, modelId ?? ''),
    { enabled: !!modelId },
  )

  const versionsListQ = useOrgQuery(
    modelsKeys.versions(modelId ?? ''),
    (orgId) => fetchModelVersions(orgId, modelId ?? ''),
    { enabled: !!modelId },
  )

  // Polls every 2s while the fetched version is still missing/validating — note
  // this keeps polling when data is undefined (unlike the other pollWhile sites).
  const polledVersionQ = useOrgQuery(
    modelsKeys.version(modelId ?? '', createdVersionId ?? ''),
    (orgId) => fetchModelVersion(orgId, modelId ?? '', createdVersionId ?? ''),
    {
      enabled: !!modelId && !!createdVersionId,
      pollWhile: (data) => !data || data.lifecycleState === 'validating',
      pollMs: 2000,
    },
  )

  const polledVersion = polledVersionQ.data
  const [validatingElapsed, setValidatingElapsed] = useState(0)
  const validatingStartRef = useRef<number | null>(null)

  // Pin-to-storage: synchronous server-side staging of a hub version's weight bytes
  // — minutes for large weights, so the button swaps to progress copy while pending.
  const pin = useOrgMutation(
    (orgId, versionId: string) => pinVersion(orgId, versionId),
    {
      onSuccess: (data) => {
        void qc.invalidateQueries({ queryKey: modelsKeys.all(activeOrgId) })
        toast({
          variant: 'success',
          title: data.alreadyPinned ? t('modelDetail.versions.hub.pinned') : t('modelDetail.versions.hub.pinSuccessTitle'),
          description: t('modelDetail.versions.hub.pinSuccessDesc', { files: data.newlyStaged.files, bytes: data.newlyStaged.bytes }),
        })
      },
      onError: (e: unknown) => {
        const m = formatApiError(e, t('modelDetail.versions.hub.pinFailed'))
        toast({ variant: 'error', title: t('modelDetail.versions.hub.pinFailed'), description: m })
      },
    },
  )

  useEffect(() => {
    const isValidating = polledVersion?.lifecycleState === 'validating' && !!createdVersionId
    if (isValidating) {
      if (validatingStartRef.current == null) validatingStartRef.current = Date.now()
      const id = window.setInterval(() => {
        if (validatingStartRef.current != null) setValidatingElapsed(Math.floor((Date.now() - validatingStartRef.current) / 1000))
      }, 1000)
      return () => window.clearInterval(id)
    }
    validatingStartRef.current = null
    setValidatingElapsed(0)
    return undefined
  }, [polledVersion?.lifecycleState, createdVersionId])

  const versions: ModelVersion[] = (() => {
    const base = versionsListQ.data ?? []
    if (!createdVersionId) return base
    if (polledVersion) {
      const idx = base.findIndex((x) => x.id === polledVersion.id)
      if (idx >= 0) {
        const copy = [...base]
        copy[idx] = polledVersion
        return copy
      }
      return [polledVersion, ...base]
    }
    return base
  })()

  const filteredVersions = versions.filter((v) => !tagFilter || (v.tag || '').toLowerCase().includes(tagFilter.toLowerCase()))

  const totalFileBytes = files.reduce((sum, f) => sum + f.size, 0)
  // Upload progress / validation status stays visible even when the form is collapsed.
  const hasUploadActivity = busy || progress !== null || uploadPct !== null || msg !== null || err !== null || createdVersionId !== null

  function handleCopy(text: string, key: string) {
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(key)
        window.setTimeout(() => setCopied((prev) => (prev === key ? null : prev)), 1500)
      },
      () => {},
    )
  }

  async function handleUploadAndCreate() {
    if (!files.length || !modelId || !activeOrgId) return
    setBusy(true)
    setErr(null)
    setMsg(null)
    setProgress(t('modelDetail.progress.hashing'))
    const controller = new AbortController()
    uploadAbortRef.current = controller
    try {
      const blobs: Array<{ sha256: string; size: number; originalPath: string }> = []
      for (let i = 0; i < files.length; i++) {
        const f = files[i]!
        setUploadPct(Math.round((i / files.length) * 100))
        const { sha256 } = await uploadBlob(f, activeOrgId, {
          signal: controller.signal,
          onProgress: (p) => {
            setProgress(t(p.phase === 'hashing' ? 'modelDetail.progress.hashing' : 'modelDetail.progress.uploading'))
            setUploadPct(Math.round(((i + p.pct / 100) / files.length) * 100))
          },
        })
        blobs.push({ sha256, size: f.size, originalPath: f.name })
      }
      setUploadPct(null)

      // Real backend assembles the manifest server-side from the uploaded blob
      // list — clients cannot mint a manifestUri before the version id exists.
      // An explicit manifestUri is only for pre-staged manifests.
      const explicitUri = manifestUri.trim()
      const created = await createModelVersion(activeOrgId, modelId, explicitUri
        ? { manifestUri: explicitUri, tag: tag || undefined, lineageType: 'upload' }
        : { blobs, tag: tag || undefined, lineageType: 'upload' })
      if (!created?.id) throw new Error(t('modelDetail.uploadFailed.createFailed'))
      setCreatedVersionId(created.id)
      setMsg(t('modelDetail.progress.versionCreated'))
      setProgress(null)
      void qc.invalidateQueries({ queryKey: modelsKeys.all(activeOrgId) })
      toast({ variant: 'success', title: t('modelDetail.versionCreated.toastTitle'), description: t('modelDetail.versionCreated.toastDesc', { id: created.id.slice(0, 8) }) })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setMsg(t('modelDetail.progress.uploadCancelled'))
        setProgress(null)
        setUploadPct(null)
        return
      }
      const m =
        e instanceof UploadError && e.code === 'FILE_TOO_LARGE'
          ? t('modelDetail.uploadFailed.fileTooLarge', { limit: Math.round(MAX_UPLOAD_BYTES / 1024 ** 3) })
          : formatApiError(e, t('modelDetail.uploadFailed.toastTitle'))
      setErr(m)
      setProgress(null)
      setUploadPct(null)
      toast({ variant: 'error', title: t('modelDetail.uploadFailed.toastTitle'), description: m })
    } finally {
      setBusy(false)
      uploadAbortRef.current = null
    }
  }

  const modelsHref = '/models'

  if (!activeOrgId)
    return (
      <BlueprintShell>
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
            <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('modelDetail.noOrg.text')}</p>
            <div className="mt-3 flex justify-center">
              <AnnouncementPill variant="outline" onClick={() => window.location.assign('/models')}>
                {t('modelDetail.noOrg.goToModels')}
              </AnnouncementPill>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  if (modelQ.isLoading) {
    return (
      <BlueprintShell>
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="h-5 w-32 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
            <div className="mt-3 h-4 w-full animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
            <div className="mt-2 h-3 w-2/3 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="h-4 w-28 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
            <div className="mt-3 grid gap-4 md:grid-cols-3">
              <div className="h-9 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
              <div className="h-9 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
              <div className="h-9 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  }
  if (modelQ.isError) {
    const e = modelQ.error
    const text = formatApiError(e, t('common.error'))
    return (
      <BlueprintShell>
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
            <p className="font-mono text-xs tabular-nums text-enterprise-muted">{text}</p>
            <div className="mt-3 flex justify-center gap-2">
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => modelQ.refetch()}>
                {t('modelDetail.retry')}
              </Button>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  }

  const model = modelQ.data
  const modelName = model?.name ?? modelId ?? ''
  // Seeded mock rows carry a "(seeded)" description suffix — never surface it.
  const modelDesc = (model?.description ?? '').replace(/\s*\(seeded\)\s*$/, '').trim()

  return (
    <div className="space-y-4">
      <nav aria-label={t('common.breadcrumb')} className="flex flex-wrap items-center gap-1 font-mono text-xs tabular-nums text-enterprise-muted">
        <Link
          to={modelsHref}
          className="rounded-none px-1 py-0.5 hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          {t('modelDetail.modelsBreadcrumb')}
        </Link>
        <span aria-hidden="true" className="text-enterprise-muted">
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
        </span>
        <span aria-current="page" className="max-w-[32ch] truncate font-medium text-enterprise-text" title={modelName}>
          {modelName}
        </span>
        <span aria-hidden="true" className="text-enterprise-muted">
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
        </span>
        <span className="font-mono text-enterprise-muted">{t('modelDetail.version')}</span>
      </nav>

      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <h1 className="min-w-0 flex-1 break-all font-mono text-xl font-bold tracking-tight text-enterprise-text sm:text-2xl" title={modelName}>
          {modelName}
          {model?.lifecycleState && (
            <Badge variant={stateBadge(model.lifecycleState)} className="ml-2 align-middle font-mono text-xs tabular-nums">
              {t(`quantization.state.${model.lifecycleState}`, { defaultValue: model.lifecycleState }) as string}
            </Badge>
          )}
        </h1>
      </div>

      <BlueprintShell className="overflow-hidden">
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <TerminalCard title={t('modelDetail.overview.title')} subtitle={t('modelDetail.overview.subtitle')} className="rounded-none border-0 shadow-none">
              <div className="space-y-3">
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-enterprise-muted">
                    <span className="text-enterprise-muted">{t('modelDetail.fields.id')}</span>
                    <CopyableId id={model?.id ?? modelId} len={8} monoClassName="tabular-nums" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-enterprise-muted">
                    <span className="text-enterprise-muted">{t('modelDetail.fields.defaultVersionId')}</span>
                    {model?.defaultVersionId ? (
                      <CopyableId id={model.defaultVersionId} len={8} monoClassName="tabular-nums" />
                    ) : (
                      <span className="font-mono text-xs tabular-nums text-enterprise-muted">—</span>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-enterprise-muted" title={model?.createdAt ?? ''}>
                    <span className="text-enterprise-muted">{t('modelDetail.fields.created')}</span> {formatDateTimeLocale(model?.createdAt, locale)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-enterprise-muted" title={model?.updatedAt ?? ''}>
                    <span className="text-enterprise-muted">{t('modelDetail.fields.updated')}</span> {formatDateTimeLocale(model?.updatedAt, locale)}
                  </span>
                </div>
                {modelDesc ? <p className="max-w-prose font-mono text-xs tabular-nums leading-5 text-enterprise-muted">{modelDesc}</p> : <p className="font-mono text-xs tabular-nums text-enterprise-muted">—</p>}
              </div>
            </TerminalCard>
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <TerminalCard
              title={t('modelDetail.createVersion.title')}
              subtitle={t('modelDetail.createVersion.subtitle')}
              headerAction={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-8 rounded-full font-mono text-xs"
                  onClick={() => setCreateOpen((v) => !v)}
                  aria-expanded={createOpen}
                  aria-controls="model-version-create"
                >
                  {createOpen ? t('modelDetail.createVersion.collapse') : t('modelDetail.createVersion.expand')}
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${createOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </Button>
              }
              className="rounded-none border-0 shadow-none"
              padded={false}
            >
              {createOpen || hasUploadActivity ? (
              <div id="model-version-create" className="space-y-4 p-4">
                {createOpen ? (
                <>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="weight-file" className="font-mono text-xs tabular-nums">
                      {t('modelDetail.createVersion.weightLabel')}
                    </Label>
                    <Input
                      id="weight-file"
                      type="file"
                      accept=".bin,.safetensors,.json,.pt,.gguf"
                      multiple
                      aria-describedby="weight-help"
                      onChange={(e) => {
                        setFiles(e.target.files ? Array.from(e.target.files) : [])
                        setHubHintDismissed(false)
                      }}
                      className="rounded-none font-mono text-xs tabular-nums"
                    />
                    <p id="weight-help" className="font-mono text-xs tabular-nums leading-none text-enterprise-muted">
                      {t('modelDetail.createVersion.weightHelp')}
                    </p>
                    {totalFileBytes > 10 * 1024 ** 3 && !hubHintDismissed && (
                      <p className="flex items-start gap-1 font-mono text-xs tabular-nums leading-4 text-enterprise-muted">
                        <span className="min-w-0 flex-1">{t('modelDetail.createVersion.hubImportHint')}</span>
                        <IconButton
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 shrink-0 text-enterprise-muted hover:bg-enterprise-raised"
                          aria-label={t('common.close')}
                          onClick={() => setHubHintDismissed(true)}
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </IconButton>
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="manifest-uri" className="font-mono text-xs tabular-nums">
                      {t('modelDetail.createVersion.manifestLabel')}
                    </Label>
                    <Input
                      id="manifest-uri"
                      value={manifestUri}
                      onChange={(e) => setManifestUri(e.target.value)}
                      placeholder={t('modelDetail.createVersion.manifestPlaceholder')}
                      className="rounded-none font-mono text-xs tabular-nums"
                      aria-describedby="manifest-help"
                    />
                    <p id="manifest-help" className="font-mono text-xs tabular-nums leading-none text-enterprise-muted">
                      {t('modelDetail.createVersion.manifestHelp')}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tag-input" className="font-mono text-xs tabular-nums">
                      {t('modelDetail.createVersion.tagLabel')}
                    </Label>
                    <Input
                      id="tag-input"
                      value={tag}
                      onChange={(e) => setTag(e.target.value)}
                      placeholder={t('modelDetail.createVersion.tagPlaceholder')}
                      className="rounded-none font-mono text-xs tabular-nums"
                    />
                    <p className="font-mono text-xs tabular-nums leading-none text-enterprise-muted">{t('modelDetail.createVersion.tagHelp')}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={handleUploadAndCreate} loading={busy} disabled={!files.length} className="rounded-full">
                    {t('modelDetail.createVersion.upload')}
                  </Button>
                  <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('modelDetail.createVersion.hint')}</span>
                </div>
                </>
                ) : null}

                <div aria-live="polite" className="space-y-2">
                  {progress && (
                    <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-2 font-mono text-xs tabular-nums text-enterprise-text">{progress}</div>
                  )}
                  {uploadPct !== null && (
                    <div className="flex items-center gap-3 rounded-none border border-enterprise-border bg-enterprise-surface p-2">
                      <div
                        className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-enterprise-border-subtle"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={uploadPct}
                        aria-label={t('modelDetail.progress.uploading')}
                      >
                        <div className="h-full bg-enterprise-indigo motion-transition-fast" style={{ width: `${uploadPct}%` }} />
                      </div>
                      <span className="w-12 shrink-0 text-right font-mono text-xs tabular-nums text-enterprise-text">{uploadPct}%</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 shrink-0 rounded-full px-3 font-mono text-xs"
                        onClick={() => uploadAbortRef.current?.abort()}
                      >
                        {t('modelDetail.progress.cancel')}
                      </Button>
                    </div>
                  )}
                  {msg && <div className="rounded-none border border-[#6366F1]/20 bg-[#6366F1]/10 p-3 font-mono text-xs tabular-nums text-enterprise-text">{msg}</div>}
                  {err && <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs tabular-nums text-enterprise-text">{err}</div>}
                </div>

                {polledVersion && polledVersion.lifecycleState === 'validating' && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium text-enterprise-text"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 motion-safe:animate-pulse motion-reduce:animate-none rounded-full bg-enterprise-success" aria-hidden="true" />
                    <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <Badge variant={stateBadge('validating')} className="font-mono text-xs tabular-nums">
                      {t('modelDetail.validation.validating')}
                    </Badge>
                    <span aria-hidden="true">→</span>
                    <Badge variant="outline" className="font-mono text-xs tabular-nums">
                      {t('modelDetail.validation.available')}
                    </Badge>
                    <span>
                      {t('modelDetail.versions.validatingWithSeconds', { seconds: validatingElapsed })}<span aria-hidden="true"> · </span>{t('modelDetail.validation.usuallyUnder')}
                    </span>
                  </div>
                )}
                {polledVersion && polledVersion.lifecycleState !== 'validating' && createdVersionId && (
                  <div className="flex flex-wrap items-center gap-2 rounded-none border border-[#6366F1]/20 bg-[#6366F1]/10 p-2 font-mono text-xs tabular-nums font-medium text-enterprise-text">
                    <Badge variant={stateBadge(polledVersion.lifecycleState)} className="font-mono text-xs tabular-nums">
                      {polledVersion.lifecycleState}
                    </Badge>
                    <span className="hidden sm:inline">{t('modelDetail.validation.validatingToAvailable')}</span>
                    {polledVersion.lifecycleState === 'available' ? (
                      <Link
                        to={`/deployments?modelId=${modelId}&versionId=${polledVersion.id}`}
                        className="ml-auto inline-flex min-h-8 items-center justify-center rounded-full border border-[#6366F1]/20 bg-enterprise-surface px-3 py-1 font-mono text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                      >
                        {t('modelDetail.validation.deployThis')}
                      </Link>
                    ) : null}
                  </div>
                )}

              </div>
              ) : null}
            </TerminalCard>
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <TerminalCard
              title={t('modelDetail.versions.title')}
              subtitle={t('modelDetail.versions.subtitle')}
              headerAction={
                <span className="hidden font-mono text-xs tabular-nums text-enterprise-muted sm:inline">{t('modelDetail.versions.total', { count: versions.length })}</span>
              }
              className="rounded-none border-0 shadow-none"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 max-w-xs">
                    <Input
                      placeholder={t('modelDetail.versions.filterPlaceholder')}
                      value={tagFilter}
                      onChange={(e) => setTagFilter(e.target.value)}
                      className="rounded-none pr-8 font-mono text-xs tabular-nums"
                      aria-label={t('modelDetail.versions.filterPlaceholder')}
                    />
                    {tagFilter && (
                      <IconButton
                        type="button"
                        onClick={() => setTagFilter('')}
                        className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2 text-enterprise-muted hover:bg-enterprise-raised"
                        aria-label={t('modelDetail.versions.filterClear')}
                        size="sm"
                        variant="ghost"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </IconButton>
                    )}
                  </div>
                  <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('modelDetail.versions.shown', { count: filteredVersions.length })}</span>
                </div>

                {versionsListQ.isLoading ? (
                  <div className="space-y-2">
                    <div className="h-8 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
                    <div className="h-10 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
                    <div className="h-10 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
                    <div className="h-10 animate-pulse rounded-none bg-enterprise-surface motion-reduce:animate-none" />
                  </div>
                ) : versionsListQ.isError ? (
                  <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
                    <p className="font-mono text-xs tabular-nums text-enterprise-muted">
                      {formatApiError(versionsListQ.error, t('common.error'))}
                    </p>
                    <div className="mt-3 flex justify-center gap-2">
                      <Button variant="outline" size="sm" className="rounded-full" onClick={() => versionsListQ.refetch()}>
                        {t('modelDetail.retry')}
                      </Button>
                    </div>
                  </div>
                ) : filteredVersions.length === 0 ? (
                  <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
                    <p className="font-mono text-xs tabular-nums text-enterprise-muted">
                      {versions.length === 0 ? t('modelDetail.versions.emptyNoVersions') : t('modelDetail.versions.emptyNoMatch')}
                    </p>
                    {versions.length === 0 ? (
                      <div className="mt-3 flex justify-center">
                        <AnnouncementPill variant="outline" onClick={() => {
                          setCreateOpen(true)
                          window.setTimeout(() => document.getElementById('weight-file')?.focus(), 50)
                        }}>
                          {t('modelDetail.versions.uploadFirst')}
                        </AnnouncementPill>
                      </div>
                    ) : (
                      <div className="mt-3 flex justify-center">
                        <AnnouncementPill variant="outline" onClick={() => setTagFilter('')}>
                          {t('modelDetail.versions.filterClear')}
                        </AnnouncementPill>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-none border border-enterprise-border">
                    <table className="min-w-[720px] w-full text-left">
                      <caption className="sr-only">{t('modelDetail.versions.table.caption')}</caption>
                      <thead className="bg-enterprise-surface text-enterprise-muted">
                        <tr className="border-b border-enterprise-border">
                          <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            {t('modelDetail.versions.table.number')}
                          </th>
                          <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            {t('modelDetail.versions.table.tag')}
                          </th>
                          <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            {t('modelDetail.versions.table.state')}
                          </th>
                          <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            {t('modelDetail.versions.table.detection')}
                          </th>
                          <th scope="col" className="hidden whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide lg:table-cell">
                            {t('modelDetail.versions.table.lineage')}
                          </th>
                          <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            {t('modelDetail.versions.table.created')}
                          </th>
                          <th scope="col" className="whitespace-nowrap bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums font-medium tracking-wide">
                            {t('modelDetail.versions.table.action')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-enterprise-border bg-enterprise-surface">
                        {filteredVersions.map((v) => (
                          <tr
                            key={v.id}
                            className="bg-enterprise-surface transition-colors hover:bg-enterprise-raised motion-reduce:transition-none"
                          >
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums">#{v.versionNumber ?? '—'}</td>
                            <td className="px-3 py-2.5 font-mono text-xs tabular-nums">
                              <div>{v.tag ?? '—'}</div>
                              {v.source === 'hub' && (
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <Badge variant="info" className="font-mono text-xs tabular-nums">
                                    {t('modelDetail.versions.hub.badge')}
                                  </Badge>
                                  {v.hubRef ? <CopyableId value={v.hubRef} len={16} /> : null}
                                  {v.stagedAt ? (
                                    <Badge variant="success" className="font-mono text-xs tabular-nums">
                                      {t('modelDetail.versions.hub.pinned')}
                                    </Badge>
                                  ) : null}
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5">
                              <Badge variant={stateBadge(v.lifecycleState)} className="font-mono text-xs tabular-nums">
                                {t(`quantization.state.${v.lifecycleState}`, { defaultValue: v.lifecycleState }) as string}
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5">
                              <DetectionCell dr={v.detectionResult} t={t} />
                            </td>
                            <td className="hidden whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums lg:table-cell">{v.lineageType ?? '—'}</td>
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums text-enterprise-muted" title={v.createdAt ?? ''}>
                              {formatDateLocale(v.createdAt, locale)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5">
                              {v.source === 'hub' && !v.stagedAt ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  loading={pin.isPending && pin.variables === v.id}
                                  disabled={pin.isPending && pin.variables === v.id}
                                  className="h-8 rounded-full px-3 font-mono text-xs tabular-nums"
                                  onClick={() => pin.mutate(v.id)}
                                >
                                  {pin.isPending && pin.variables === v.id
                                    ? t('modelDetail.versions.hub.pinPending')
                                    : t('modelDetail.versions.hub.pin')}
                                </Button>
                              ) : v.lifecycleState === 'available' ? (
                                <Link
                                  to={`/deployments?modelId=${modelId}&versionId=${v.id}`}
                                  className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                                >
                                  {t('modelDetail.versions.deploy')}
                                </Link>
                              ) : v.lifecycleState === 'validating' ? (
                                <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-enterprise-text">
                                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-enterprise-success motion-reduce:animate-none" aria-hidden="true" /> {t('modelDetail.versions.validatingWithSeconds', { seconds: validatingElapsed })}
                                </span>
                              ) : (
                                <span className="font-mono text-xs tabular-nums text-enterprise-muted">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </TerminalCard>
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <ServerlessEstimatePanel orgId={activeOrgId} modelId={modelId ?? ''} versions={versions} />
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>

      <JsonViewer data={modelQ.data} title={t('common.rawJson')} defaultCollapsed variant="reference" collapsedLabel={t('common.rawJson')} />
    </div>
  )
}

function DetectionCell({ dr, t }: { dr: DetectionResult; t: TFunction }) {
  if (!dr) return <span className="font-mono text-xs tabular-nums text-enterprise-muted">—</span>
  const hasDetails = (dr.warnings && dr.warnings.length > 0) || (dr.compatibleRuntimes && dr.compatibleRuntimes.length > 0)
  return (
    <div className="max-w-[280px] space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="secondary" className="font-mono text-xs tabular-nums">
          {dr.family ?? '—'}
        </Badge>
        <Badge variant={confidenceBadge(dr.confidence)} className="font-mono text-xs tabular-nums">
          {dr.confidence ?? '—'}
        </Badge>
        {typeof dr.minVramMb === 'number' && <span className="font-mono text-xs tabular-nums text-enterprise-muted">{dr.minVramMb} MB</span>}
      </div>
      {(dr.architecture || typeof dr.detectedVia === 'number') && (
        <div
          className="truncate font-mono text-xs tabular-nums text-enterprise-muted"
          title={`${dr.architecture ?? ''} ${typeof dr.detectedVia === 'number' ? t('modelDetail.detection.via', { via: dr.detectedVia }) : ''}`}
        >
          {dr.architecture && <span className="truncate">{dr.architecture}</span>}
          {dr.architecture && typeof dr.detectedVia === 'number' && (
            <span className="text-enterprise-muted" aria-hidden="true">
              {' '}
              ·{' '}
            </span>
          )}
          {typeof dr.detectedVia === 'number' && <span className="text-enterprise-muted">{t('modelDetail.detection.via', { via: dr.detectedVia })}</span>}
        </div>
      )}
      {hasDetails && (
        <details className="group">
          <summary className="cursor-pointer list-none rounded-none font-mono text-xs tabular-nums text-enterprise-muted underline underline-offset-2 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            {t('modelDetail.detection.details')}
          </summary>
          <div className="mt-1 space-y-1">
            {dr.warnings && dr.warnings.length > 0 && <div className="font-mono text-xs tabular-nums text-enterprise-muted">{t('modelDetail.detection.warnings', { warnings: dr.warnings.join(', ') })}</div>}
            {dr.compatibleRuntimes && dr.compatibleRuntimes.length > 0 && (
              <div className="font-mono text-xs tabular-nums text-enterprise-muted">{t('modelDetail.detection.runtimes', { runtimes: dr.compatibleRuntimes.map((r) => r.runtime).join(', ') })}</div>
            )}
          </div>
        </details>
      )}
    </div>
  )
}

function confidenceBadge(c: string): BadgeVariant {
  switch (c) {
    case 'high':
      return 'success'
    case 'medium':
      return 'info'
    case 'low':
      return 'warning'
    case 'very_low':
      return 'danger'
    default:
      return 'secondary'
  }
}
