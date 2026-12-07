import { useEffect, useRef, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { explainError } from '@/lib/error-taxonomy'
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

  const polledVersionQ = useOrgQuery(
    modelsKeys.version(modelId ?? '', createdVersionId ?? ''),
    (orgId) => fetchModelVersion(orgId, modelId ?? '', createdVersionId ?? ''),
    {
      enabled: !!modelId && !!createdVersionId,
      pollWhile: (data) => !data || data.lifecycleState === 'validating',
      pollMs: 2000,
    },
  )

  const removeModel = useOrgMutation(
    (orgId) => deleteModel(orgId, modelId ?? ''),
    {
      onSuccess: () => {
        setDeleteConfirm(false)
        void qc.invalidateQueries({ queryKey: modelsKeys.all(activeOrgId) })
        toast({
          variant: 'success',
          title: t('modelDetail.deletedTitle'),
          description: t('modelDetail.deletedDesc', { name: modelQ.data?.name ?? modelId ?? '' }),
        })
        navigate('/models')
      },
      onError: (e: unknown) => {
        setDeleteConfirm(false)
        toast({ variant: 'error', title: t('modelDetail.deleteFailed'), description: explainError(e, { scope: 'models', fallback: t('modelDetail.deleteFailed'), t }).message })
      },
    },
  )

  const polledVersion = polledVersionQ.data
  const [validatingElapsed, setValidatingElapsed] = useState(0)
  const validatingStartRef = useRef<number | null>(null)
  const isValidating = polledVersion?.lifecycleState === 'validating' && !!createdVersionId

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

  const baseCandidates = versions.filter((v) => v.lifecycleState === 'available' && v.detectionResult)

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
            <ListError message={explainError(modelQ.error, { scope: 'models', fallback: t('models.loadFailed'), t }).message} onRetry={() => modelQ.refetch()} />
          </BlueprintGridCell>
        </BlueprintGrid>
      </BlueprintShell>
    )
  }

  const model = modelQ.data
  const modelName = model?.name ?? modelId ?? ''
  const modelDesc = (model?.description ?? '').trim()
  const resolvedId = model?.id ?? modelId ?? ''

  const metaItems: DetailItem[] = [
    { key: 'id', label: t('modelDetail.fields.id'), value: <CopyableId id={resolvedId} len={8} /> },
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
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/models"
              aria-label={t('modelDetail.modelsBreadcrumb')}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('modelDetail.modelsBreadcrumb')}
            </Link>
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
            <CopyableId id={resolvedId} len={8} className="shrink-0" />
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {model?.lifecycleState !== 'deleted' ? (
                <>
                  <Link
                    to={`/deployments?modelId=${encodeURIComponent(resolvedId)}${model?.defaultVersionId ? `&versionId=${encodeURIComponent(model.defaultVersionId)}` : ''}`}
                    className="inline-flex h-8 shrink-0 items-center rounded-full bg-enterprise-indigo px-3 text-xs font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                  >
                    {t('consoleUx.handoff.deploy')}
                  </Link>
                  <Link
                    to={`/training?new=1&modelId=${encodeURIComponent(resolvedId)}`}
                    className="inline-flex h-8 shrink-0 items-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 text-xs font-medium text-enterprise-text hover:border-enterprise-dim hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                  >
                    {t('consoleUx.handoff.tune')}
                  </Link>
                </>
              ) : null}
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
      </div>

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
