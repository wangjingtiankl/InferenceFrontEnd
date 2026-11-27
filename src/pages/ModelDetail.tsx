import { useEffect, useRef, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { modelsKeys, fetchModel, fetchModelVersions, fetchModelVersion, deleteModel } from '@/lib/resources/models'
import { Button } from '@/components/ui/button'
import { ChevronDown, ChevronLeft } from 'lucide-react'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { ConfirmDialog, CONFIRM_TOKEN } from '@/components/ui/confirm-dialog'
import { useToast } from '@/components/ui/toast'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { JsonViewer } from '@/components/JsonViewer'
import { ServerlessEstimatePanel } from '@/components/ServerlessEstimatePanel'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import { DetailList, type DetailItem } from '@/components/DetailList'
import { useTranslation } from 'react-i18next'
import { formatDateLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { AdapterUploadCard } from './model-detail/AdapterUploadCard'
import { VersionsCard } from './model-detail/VersionsCard'
import type { ModelVersion } from '@/types/api'

export function ModelDetail() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { modelId } = useParams<{ modelId: string }>()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { toast } = useToast()
  const orgGuard = useOrgGuard({ titleKey: 'common.noOrgTitle', descKey: 'modelDetail.noOrg.text', illustration: 'models' })

  const [createdVersionId, setCreatedVersionId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  // gh #79 — the delete dialog. Soft-deleting has no restore route in the
  // platform, so it sits behind a typed token rather than a plain confirm.
  const [deleteConfirm, setDeleteConfirm] = useState(false)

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

  // gh #79 — 删除模型. `DELETE /api/models/{modelId}` was on the wire from the
  // start; the console never wired it, so a wrong or stale registration could
  // not be taken out of the lists at all. It is a SOFT delete: the row flips
  // to `deleted`, drops out of the model list and every picker, and nothing
  // else is touched — a deployment already serving off one of its versions
  // reads the version row, not the model row, so it keeps running.
  const removeModel = useOrgMutation(
    (orgId) => deleteModel(orgId, modelId ?? ''),
    {
      onSuccess: () => {
        setDeleteConfirm(false)
        // One prefix invalidates everything the row feeds: the list it drops
        // out of, this detail, and the versions under it.
        void qc.invalidateQueries({ queryKey: modelsKeys.all(activeOrgId) })
        toast({
          variant: 'success',
          title: t('modelDetail.deletedTitle'),
          description: t('modelDetail.deletedDesc', { name: modelQ.data?.name ?? modelId ?? '' }),
        })
        // The console has no screen for a deleted model — it appears in no
        // list — so the honest landing page after a delete is the list.
        navigate('/models')
      },
      onError: (e: unknown) => {
        setDeleteConfirm(false)
        toast({ variant: 'error', title: t('modelDetail.deleteFailed'), description: formatApiError(e, t('modelDetail.deleteFailed')) })
      },
    },
  )

  const polledVersion = polledVersionQ.data
  const [validatingElapsed, setValidatingElapsed] = useState(0)
  const validatingStartRef = useRef<number | null>(null)
  const isValidating = polledVersion?.lifecycleState === 'validating' && !!createdVersionId

  // The elapsed clock is derived: it only means something while validating, and
  // it restarts from zero each time validation starts. Adjusting the state
  // during render (React's "reset when a source changes" idiom) restarts it in
  // the same commit instead of a render behind.
  const [prevValidating, setPrevValidating] = useState(isValidating)
  if (isValidating !== prevValidating) {
    setPrevValidating(isValidating)
    if (isValidating) setValidatingElapsed(0)
  }

  useEffect(() => {
    if (!isValidating) {
      validatingStartRef.current = null
      return undefined
    }
    if (validatingStartRef.current == null) validatingStartRef.current = Date.now()
    const id = window.setInterval(() => {
      if (validatingStartRef.current != null) setValidatingElapsed(Math.floor((Date.now() - validatingStartRef.current) / 1000))
    }, 1000)
    return () => window.clearInterval(id)
  }, [isValidating])

  // Zero once validation stops — the counter is only meaningful while it runs.
  const elapsedSeconds = isValidating ? validatingElapsed : 0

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

  // Adapter bases (ADR-0045): this model's available versions carrying a
  // detectionResult — the backend requires an available, detected parent.
  const baseCandidates = versions.filter((v) => v.lifecycleState === 'available' && v.detectionResult)

  // `|| !activeOrgId` is runtime-dead (ready implies an org) — TS narrowing for the body below.
  if (orgGuard.state !== 'ready' || !activeOrgId)
    return (
      <BlueprintShell>
        {orgGuard.node}
      </BlueprintShell>
    )
  if (modelQ.isLoading) {
    return (
      <BlueprintShell>
        <div className="p-4">
          <ListSkeleton count={3} />
        </div>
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
      value: <span title={model?.createdAt ?? ''}>{formatDateLocale(model?.createdAt, locale)}</span>,
    },
    {
      key: 'updated',
      label: t('modelDetail.fields.updated'),
      value: <span title={model?.updatedAt ?? ''}>{formatDateLocale(model?.updatedAt, locale)}</span>,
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
            {/* 无 flex-1：与 DeploymentDetail 同模式 — 标题按内容宽度参与 flex-wrap，
                手机上整块换行而不是被 shrink-0 的徽章/按钮挤成逐字竖排 */}
            <div className="min-w-0">
              <p className="text-xs font-mono text-enterprise-muted">{t('modelDetail.overview.title')}</p>
              <h1
                className="min-w-0 break-all font-mono text-[clamp(1.25rem,2.5vw,1.75rem)] font-bold leading-tight tracking-[-0.02em] text-enterprise-text"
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
              {createOpen ? t('modelDetail.adapter.collapse') : t('modelDetail.adapter.expand')}
              <ChevronDown className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${createOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </Button>
            {/* gh #79 — 删除模型. Hidden once the row is already deleted: the
                delete is idempotent server-side, but offering it again on a row
                the lists no longer show only invites a second, pointless
                irreversible click. */}
            {model?.lifecycleState !== 'deleted' ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="shrink-0"
                onClick={() => setDeleteConfirm(true)}
              >
                {t('modelDetail.delete')}
              </Button>
            ) : null}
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

          <AdapterUploadCard
            modelId={modelId}
            createOpen={createOpen}
            baseCandidates={baseCandidates}
            createdVersionId={createdVersionId}
            onCreatedVersion={setCreatedVersionId}
            polledVersion={polledVersion}
            validatingElapsed={elapsedSeconds}
          />

          <VersionsCard
            modelId={modelId}
            versions={versions}
            versionsListQ={versionsListQ}
            validatingElapsed={elapsedSeconds}
          />

          <BlueprintGridCell className="bg-enterprise-surface p-0">
            <ServerlessEstimatePanel orgId={activeOrgId} modelId={modelId ?? ''} versions={versions} />
          </BlueprintGridCell>
        </BlueprintGrid>

        <div className="px-0 pb-4 pt-2">
          <JsonViewer data={modelQ.data} title={t('common.rawJson')} variant="reference" collapsedLabel={t('common.rawJson')} />
        </div>
      </div>

      {/* gh #79 — tier 3: the backend keeps the row but publishes no restore
          route, so from the console a delete is final. The description states
          what the platform actually does (a list/picker removal, no cascade to
          live deployments) instead of implying the bytes were destroyed. */}
      <ConfirmDialog
        open={deleteConfirm}
        onOpenChange={(open) => {
          if (!open) setDeleteConfirm(false)
        }}
        title={t('modelDetail.deleteTitle')}
        description={t('modelDetail.deleteDesc', { name: modelName })}
        confirmText={t('modelDetail.delete')}
        cancelText={t('common.cancel')}
        variant="destructive"
        requirePhrase={CONFIRM_TOKEN.delete}
        loading={removeModel.isPending}
        onConfirm={() => removeModel.mutate()}
        onCancel={() => setDeleteConfirm(false)}
      />
    </BlueprintShell>
  )
}
