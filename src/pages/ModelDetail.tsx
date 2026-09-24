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
import { Loader2, X, ChevronDown, ChevronLeft } from '@/components/ui/icon'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, humanStateLabel, stateBadge, type BadgeVariant } from '@/components/ui/badge'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell } from '@/components/blueprint'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { JsonViewer } from '@/components/JsonViewer'
import { ServerlessEstimatePanel } from '@/components/ServerlessEstimatePanel'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, type Column } from '@/components/ui/table'
import { ListError, EmptyState } from '@/components/ui/list-row'
import { DetailList, type DetailItem } from '@/components/DetailList'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/components/ui/toast'
import { formatDateLocale, formatDateTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import type { TFunction } from 'i18next'
import type { ModelVersion, DetectionResult } from '@/types/api'

// No-org CTA with zero orgs: create one inline — the header's creation
// control is hidden on mobile (hidden sm:flex), so the picker alone can't
// start setup there.
function OrgCreateAction() {
  const { t } = useTranslation()
  const { createOrg } = useOrg()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  // Contract: showing the create surface notifies Layout's picker listener
  // (ships via PR #5); the inline form stays the standalone fallback.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('togence:open-org-picker'))
  }, [])
  return (
    <form
      className="flex w-full max-w-sm items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        const trimmed = name.trim()
        if (!trimmed) return
        setCreating(true)
        try {
          await createOrg(trimmed)
        } catch (err) {
          toast({ variant: 'error', title: t('common.failed'), description: formatApiError(err, t('common.failed')) })
        } finally {
          setCreating(false)
        }
      }}
    >
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t('layout.newOrgPlaceholder')}
        aria-label={t('layout.newOrgNameAria')}
        autoFocus
        className="h-11 min-w-0 flex-1"
      />
      <Button
        type="submit"
        variant="outline"
        disabled={!name.trim() || creating}
        className="min-h-11 shrink-0 rounded-full px-5 text-sm font-medium"
      >
        {t('layout.create')}
      </Button>
    </form>
  )
}

export function ModelDetail() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { modelId } = useParams<{ modelId: string }>()
  const { activeOrgId, orgs, loading: orgsLoading, error: orgsError, refresh: refreshOrgs, switchOrg } = useOrg()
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

  // Org list fetch failed with nothing usable cached — retry before any
  // org-scoped content; a stale-but-usable orgs list is not blocked.
  if (!activeOrgId || (orgsError && orgs.length === 0))
    return (
      <BlueprintShell>
        {orgsError ? (
          <ListError message={orgsError} onRetry={refreshOrgs} className="m-4" />
        ) : (
        <EmptyState
          illustration="models"
          title={t('common.noOrgTitle')}
          description={t('modelDetail.noOrg.text')}
          className="m-4"
          action={
            orgsLoading ? null : orgs.length === 0 ? (
              <OrgCreateAction />
            ) : (
              <Select
                value=""
                onChange={(e) => {
                  if (e.target.value) switchOrg(e.target.value)
                }}
                aria-label={t('layout.selectOrg')}
                className="h-11 w-full max-w-sm"
              >
                <option value="" disabled>
                  {t('layout.selectOrgPlaceholder')}
                </option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </Select>
            )
          }
        />
        )}
      </BlueprintShell>
    )
  if (modelQ.isLoading) {
    return (
      <BlueprintShell>
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="mt-3 h-4 w-full" />
            <Skeleton className="mt-2 h-3 w-2/3" />
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <Skeleton className="h-4 w-28" />
            <div className="mt-3 grid gap-4 md:grid-cols-3">
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  }
  if (modelQ.isError) {
    return (
      <BlueprintShell>
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <ListError message={formatApiError(modelQ.error, t('common.error'))} onRetry={() => modelQ.refetch()} />
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  }

  const model = modelQ.data
  const modelName = model?.name ?? modelId ?? ''
  // Seeded mock rows carry a "(seeded)" description suffix — never surface it.
  const modelDesc = (model?.description ?? '').replace(/\s*\(seeded\)\s*$/, '').trim()

  const metaItems: DetailItem[] = [
    { key: 'id', label: t('modelDetail.fields.id'), value: <CopyableId id={model?.id ?? modelId} len={8} /> },
    {
      key: 'defaultVersionId',
      label: t('modelDetail.fields.defaultVersionId'),
      value: model?.defaultVersionId ? (
        <CopyableId id={model.defaultVersionId} len={8} />
      ) : (
        <span className="text-enterprise-muted">—</span>
      ),
    },
    {
      key: 'created',
      label: t('modelDetail.fields.created'),
      value: <span title={model?.createdAt ?? ''}>{formatDateTimeLocale(model?.createdAt, locale)}</span>,
    },
    {
      key: 'updated',
      label: t('modelDetail.fields.updated'),
      value: <span title={model?.updatedAt ?? ''}>{formatDateTimeLocale(model?.updatedAt, locale)}</span>,
    },
  ]

  // 'failed' has no version-domain mapping — humanStateLabel would fall back to
  // the deployment-domain wording ('Deploy failed'), so label it explicitly.
  const versionStateLabel = (s: string) =>
    s === 'failed' ? t('modelDetail.versions.stateFailed') : humanStateLabel(s, { t }).label

  const versionColumns: Array<Column<ModelVersion>> = [
    {
      id: 'number',
      header: t('modelDetail.versions.table.number'),
      cellClassName: 'whitespace-nowrap',
      cell: (v) => <span className="font-mono text-xs tabular-nums">#{v.versionNumber ?? '—'}</span>,
    },
    {
      id: 'tag',
      header: t('modelDetail.versions.table.tag'),
      cellClassName: 'min-w-[9rem]',
      cell: (v) => (
        <div className="font-mono text-xs tabular-nums">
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
        </div>
      ),
    },
    {
      id: 'state',
      header: t('modelDetail.versions.table.state'),
      cellClassName: 'whitespace-nowrap',
      cell: (v) => (
        <Badge variant={stateBadge(v.lifecycleState)} className="font-mono text-xs tabular-nums" title={v.lifecycleState}>
          {versionStateLabel(v.lifecycleState)}
        </Badge>
      ),
    },
    {
      id: 'detection',
      header: t('modelDetail.versions.table.detection'),
      cellClassName: 'min-w-[11rem]',
      cell: (v) => <DetectionCell dr={v.detectionResult} t={t} />,
    },
    {
      id: 'lineage',
      header: t('modelDetail.versions.table.lineage'),
      headerClassName: 'hidden lg:table-cell',
      cellClassName: 'hidden whitespace-nowrap font-mono lg:table-cell',
      cell: (v) => v.lineageType ?? '—',
    },
    {
      id: 'created',
      header: t('modelDetail.versions.table.created'),
      cellClassName: 'whitespace-nowrap text-enterprise-muted',
      cell: (v) => (
        <span className="font-mono" title={v.createdAt ?? ''}>
          {formatDateLocale(v.createdAt, locale)}
        </span>
      ),
    },
    {
      id: 'action',
      header: t('modelDetail.versions.table.action'),
      cellClassName: 'whitespace-nowrap',
      cell: (v) =>
        v.source === 'hub' && !v.stagedAt ? (
          <Button
            size="sm"
            variant="outline"
            loading={pin.isPending && pin.variables === v.id}
            disabled={pin.isPending && pin.variables === v.id}
            className="h-8 rounded-full px-3 text-xs tabular-nums"
            onClick={() => pin.mutate(v.id)}
          >
            {pin.isPending && pin.variables === v.id
              ? t('modelDetail.versions.hub.pinPending')
              : t('modelDetail.versions.hub.pin')}
          </Button>
        ) : v.lifecycleState === 'available' ? (
          <Link
            to={`/deployments?modelId=${modelId}&versionId=${v.id}`}
            className="inline-flex min-h-8 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {t('modelDetail.versions.deploy')}
          </Link>
        ) : v.lifecycleState === 'validating' ? (
          <span className="inline-flex items-center gap-1 text-xs tabular-nums text-enterprise-text">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-enterprise-success motion-reduce:animate-none" aria-hidden="true" /> {t('modelDetail.versions.validatingWithSeconds', { seconds: validatingElapsed })}
          </span>
        ) : (
          <span className="font-mono text-xs tabular-nums text-enterprise-muted">—</span>
        ),
    },
  ]

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* detail header — single back link + eyebrow + serif h1 + state + id + actions */}
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/models"
              aria-label={t('modelDetail.modelsBreadcrumb')}
              className="inline-flex h-11 min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('modelDetail.modelsBreadcrumb')}
            </Link>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-mono text-enterprise-muted">{t('modelDetail.overview.title')}</p>
              <h1
                className="mt-1 min-w-0 break-all font-serif text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-enterprise-text text-balance"
                title={modelName}
              >
                {modelName}
              </h1>
            </div>
            {model?.lifecycleState ? (
              <Badge
                variant={model.lifecycleState === 'active' ? 'success' : stateBadge(model.lifecycleState)}
                className="shrink-0 font-mono text-xs tabular-nums"
                title={model.lifecycleState}
              >
                {model.lifecycleState === 'active' ? t('models.stateActive') : humanStateLabel(model.lifecycleState, { t }).label}
              </Badge>
            ) : null}
            <CopyableId id={model?.id ?? modelId} len={8} className="shrink-0" />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="shrink-0 gap-1.5"
              onClick={() => setCreateOpen((v) => !v)}
              aria-expanded={createOpen}
              aria-controls="model-version-create"
            >
              {createOpen ? t('modelDetail.createVersion.collapse') : t('modelDetail.createVersion.expand')}
              <ChevronDown className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${createOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </Button>
          </div>
        </div>

        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <TerminalCard title={t('modelDetail.overview.title')} subtitle={t('modelDetail.overview.subtitle')} className="rounded-none border-0 shadow-none">
              <DetailList items={metaItems} />
              {modelDesc ? (
                <p className="mt-2 max-w-prose text-xs tabular-nums leading-5 text-enterprise-muted">{modelDesc}</p>
              ) : (
                <p className="mt-2 text-xs tabular-nums text-enterprise-muted">—</p>
              )}
            </TerminalCard>
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <TerminalCard
              title={t('modelDetail.createVersion.title')}
              subtitle={t('modelDetail.createVersion.subtitle')}
              className="rounded-none border-0 shadow-none"
              padded={false}
            >
              {createOpen || hasUploadActivity ? (
              <div id="model-version-create" className="space-y-4 p-4">
                {createOpen ? (
                <>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="weight-file" className="text-xs tabular-nums">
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
                    <p id="weight-help" className="text-xs tabular-nums leading-none text-enterprise-muted">
                      {t('modelDetail.createVersion.weightHelp')}
                    </p>
                    {totalFileBytes > 10 * 1024 ** 3 && !hubHintDismissed && (
                      <p className="flex items-start gap-1 text-xs tabular-nums leading-4 text-enterprise-muted">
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
                    <Label htmlFor="manifest-uri" className="text-xs tabular-nums">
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
                    <p id="manifest-help" className="text-xs tabular-nums leading-none text-enterprise-muted">
                      {t('modelDetail.createVersion.manifestHelp')}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tag-input" className="text-xs tabular-nums">
                      {t('modelDetail.createVersion.tagLabel')}
                    </Label>
                    <Input
                      id="tag-input"
                      value={tag}
                      onChange={(e) => setTag(e.target.value)}
                      placeholder={t('modelDetail.createVersion.tagPlaceholder')}
                      className="rounded-none font-mono text-xs tabular-nums"
                    />
                    <p className="text-xs tabular-nums leading-none text-enterprise-muted">{t('modelDetail.createVersion.tagHelp')}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={handleUploadAndCreate} loading={busy} disabled={!files.length} className="rounded-full">
                    {t('modelDetail.createVersion.upload')}
                  </Button>
                  <span className="text-xs tabular-nums text-enterprise-muted">{t('modelDetail.createVersion.hint')}</span>
                </div>
                </>
                ) : null}

                <div aria-live="polite" className="space-y-2">
                  {progress && (
                    <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-2 text-xs tabular-nums text-enterprise-text">{progress}</div>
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
                        className="h-7 shrink-0 rounded-full px-3 text-xs"
                        onClick={() => uploadAbortRef.current?.abort()}
                      >
                        {t('modelDetail.progress.cancel')}
                      </Button>
                    </div>
                  )}
                  {msg && <div className="rounded-none border border-[#6366F1]/20 bg-[#6366F1]/10 p-3 text-xs tabular-nums text-enterprise-text">{msg}</div>}
                  {err && <ListError message={err} />}
                </div>

                {polledVersion && polledVersion.lifecycleState === 'validating' && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2 text-xs tabular-nums font-medium text-enterprise-text"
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
                  <div className="flex flex-wrap items-center gap-2 rounded-none border border-[#6366F1]/20 bg-[#6366F1]/10 p-2 text-xs tabular-nums font-medium text-enterprise-text">
                    <Badge variant={stateBadge(polledVersion.lifecycleState)} className="font-mono text-xs tabular-nums" title={polledVersion.lifecycleState}>
                      {versionStateLabel(polledVersion.lifecycleState)}
                    </Badge>
                    <span className="hidden sm:inline">{t('modelDetail.validation.validatingToAvailable')}</span>
                    {polledVersion.lifecycleState === 'available' ? (
                      <Link
                        to={`/deployments?modelId=${modelId}&versionId=${polledVersion.id}`}
                        className="ml-auto inline-flex min-h-8 items-center justify-center rounded-full border border-[#6366F1]/20 bg-enterprise-surface px-3 py-1 text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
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
                <span className="hidden text-xs tabular-nums text-enterprise-muted sm:inline">{t('modelDetail.versions.total', { count: versions.length })}</span>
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
                  <span className="text-xs tabular-nums text-enterprise-muted">{t('modelDetail.versions.shown', { count: filteredVersions.length })}</span>
                </div>

                {versionsListQ.isLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-8" />
                    <Skeleton className="h-10" />
                    <Skeleton className="h-10" />
                    <Skeleton className="h-10" />
                  </div>
                ) : versionsListQ.isError ? (
                  <ListError message={formatApiError(versionsListQ.error, t('common.error'))} onRetry={() => versionsListQ.refetch()} />
                ) : versions.length === 0 ? (
                  <EmptyState
                    illustration="models"
                    title={t('modelDetail.versions.emptyNoVersions')}
                    action={
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 rounded-full px-5 text-sm font-medium"
                        onClick={() => {
                          setCreateOpen(true)
                          window.setTimeout(() => document.getElementById('weight-file')?.focus(), 50)
                        }}
                      >
                        {t('modelDetail.versions.uploadFirst')}
                      </Button>
                    }
                  />
                ) : filteredVersions.length === 0 ? (
                  <EmptyState
                    variant="filtered"
                    illustration="search"
                    title={t('modelDetail.versions.emptyNoMatch')}
                    onClearFilters={() => setTagFilter('')}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <Table<ModelVersion>
                      caption={t('modelDetail.versions.table.caption')}
                      ariaLabel={t('modelDetail.versions.table.caption')}
                      columns={versionColumns}
                      data={filteredVersions}
                      getRowId={(v) => v.id}
                      emptyText={t('modelDetail.versions.emptyNoMatch')}
                      className="min-w-[720px] border border-enterprise-border"
                    />
                  </div>
                )}
              </div>
            </TerminalCard>
          </BlueprintGridCell>

          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <ServerlessEstimatePanel orgId={activeOrgId} modelId={modelId ?? ''} versions={versions} />
          </BlueprintGridCell>
        </BlueprintGrid>

        <div className="px-0 py-2">
          <JsonViewer data={modelQ.data} title={t('common.rawJson')} defaultCollapsed variant="reference" collapsedLabel={t('common.rawJson')} />
        </div>
      </div>
    </BlueprintShell>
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
          <summary className="cursor-pointer list-none rounded-none text-xs tabular-nums text-enterprise-muted underline underline-offset-2 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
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
