import { useParams, Link } from 'react-router-dom'
import { useOrgGuard } from '@/components/OrgGuard'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgQuery } from '@/lib/queries'
import { trainingKeys, fetchTrainingJob } from '@/lib/resources/training'
import { modelsKeys, fetchModels } from '@/lib/resources/models'
import { useVersionModelDisplay } from '@/lib/modelDisplay'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, CONFIRM_TOKEN } from '@/components/ui/confirm-dialog'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { JsonViewer } from '@/components/JsonViewer'
import { copyText, formatDateLocale, shortId } from '@/lib/unwrap'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CopyableId } from '@/components/CopyableId'
import { DetailList, type DetailItem } from '@/components/DetailList'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import type { TrainingJob } from '@/types/api'
import { isTrainingActive, TRAINING_CANCELLABLE_STATES, TRAINING_STEPPER_FLOW } from '@/lib/states'
import { compareOutputUrl, deployVersionUrl } from './training/outputLinks'
import { TRAINING_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'
import { useJobActions } from './training/useJobActions'
import { JobErrorHint } from './training/JobErrorHint'
import { classifyTrainingFailure } from './trainingRecovery'

function hasEntries(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0
}

function FailureRecoveryPanel({
  kind,
  canResumeNow,
  baseModelId,
  datasetId,
  projectId,
}: {
  kind: ReturnType<typeof classifyTrainingFailure>
  canResumeNow: boolean
  baseModelId: string
  datasetId: string
  projectId: string | null
}) {
  const { t } = useTranslation()
  const retrainTo = `/training?new=1&modelId=${encodeURIComponent(baseModelId)}&datasetId=${encodeURIComponent(datasetId)}${projectId ? `&projectId=${encodeURIComponent(projectId)}` : ''}`
  const linkCls =
    'inline-flex min-h-9 items-center rounded-full px-4 text-xs font-medium tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none'
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-enterprise-text">{t('trainingDetail.recovery.title')}</h3>
      <p className="text-xs leading-5 text-enterprise-muted">{t(`trainingDetail.recovery.${kind}Desc`)}</p>
      {canResumeNow && kind !== 'oom' && kind !== 'quota' ? (
        <p className="text-xs leading-5 text-enterprise-muted">{t('trainingDetail.recovery.resumeFirst')}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to={retrainTo}
          className={!canResumeNow || kind === 'oom' || kind === 'quota' ? `${linkCls} bg-enterprise-indigo text-white hover:bg-enterprise-strong` : `${linkCls} border border-enterprise-border bg-enterprise-surface text-enterprise-text hover:border-enterprise-dim hover:bg-enterprise-raised`}
        >
          {t('trainingDetail.recovery.retrain')}
        </Link>
        {kind === 'quota' ? (
          <Link
            to="/billing"
            className={`${linkCls} border border-enterprise-border bg-enterprise-surface text-enterprise-text hover:border-enterprise-dim hover:bg-enterprise-raised`}
          >
            {t('trainingDetail.recovery.goBilling')}
          </Link>
        ) : null}
        {projectId ? (
          <Link
            to={`/projects/${encodeURIComponent(projectId)}`}
            className={`${linkCls} border border-enterprise-border bg-enterprise-surface text-enterprise-text hover:border-enterprise-dim hover:bg-enterprise-raised`}
          >
            {t('trainingDetail.recovery.viewProject')}
          </Link>
        ) : null}
        <Link
          to="/training"
          className={`${linkCls} border border-enterprise-border bg-enterprise-surface text-enterprise-text hover:border-enterprise-dim hover:bg-enterprise-raised`}
        >
          {t('trainingDetail.recovery.viewList')}
        </Link>
      </div>
      <p className="text-xs leading-5 text-enterprise-subtle">{t('trainingDetail.recovery.note')}</p>
    </div>
  )
}

export function TrainingDetail() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { id } = useParams<{ id: string }>()
  const orgGuard = useOrgGuard({ titleKey: 'trainingDetail.noOrgTitle', descKey: 'trainingDetail.noOrgDesc', illustration: 'training' })

  const q = useOrgQuery(
    trainingKeys.job(id ?? ''),
    (orgId) => fetchTrainingJob(orgId, id ?? ''),
    {
      pollWhile: (data) => {
        const s = data?.job?.state
        return s ? isTrainingActive(s) : false
      },
      pollMs: TRAINING_POLL_MS,
    },
  )

  const { cancel, resume, err, isQuotaError, isUpstreamUnreachable, confirmCancelId, setConfirmCancelId, confirmResumeId, setConfirmResumeId } = useJobActions()

  const versionDisplayMap = useVersionModelDisplay([q.data?.job?.baseVersionId, q.data?.job?.outputVersionId])
  const modelsQ = useOrgQuery(modelsKeys.list, (orgId) => fetchModels(orgId), { enabled: !!q.data?.job?.baseModelId })

  if (orgGuard.state !== 'ready')
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <nav aria-label={t('common.breadcrumb')} className="flex flex-wrap items-center gap-1 border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-xs text-enterprise-muted">
            <Link to="/training" className="rounded-full px-1 py-0.5 hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('trainingDetail.breadcrumbTraining')}</Link>
            <span aria-hidden="true" className="text-enterprise-muted"><ChevronRight className="h-3 w-3" aria-hidden="true" /></span>
            <span aria-current="page" className="max-w-[28ch] truncate font-mono text-enterprise-text" title={id}>{id ?? '—'}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <Link to="/training" aria-label={t('trainingDetail.backToTraining')} className="inline-flex h-11 min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />{t('trainingDetail.backToTraining')}</Link>
            <h1 className="text-balance text-h1 font-bold leading-none tracking-[-0.02em] text-enterprise-text">{t('trainingDetail.trainingJob')}</h1>
          </div>
          {orgGuard.node}
        </div>
      </BlueprintShell>
    )
  if (q.isLoading)
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <div className="flex items-center gap-2 text-xs text-enterprise-muted"><Skeleton className="h-3 w-3 rounded-full" />{t('trainingDetail.loadingJob')}</div>
        </div>
        <div className="p-4">
          <ListSkeleton count={3} />
        </div>
      </BlueprintShell>
    )
  if (q.isError) {
    return (
      <BlueprintShell>
        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <Link
            to="/training"
            aria-label={t('trainingDetail.backToTraining')}
            className="inline-flex h-11 min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('trainingDetail.backToTraining')}
          </Link>
        </div>
        <div className="p-4">
          <ListError
            message={explainError(q.error, { scope: 'training', fallback: t('trainingDetail.failedTitle'), t }).message}
            onRetry={() => q.refetch()}
          />
        </div>
      </BlueprintShell>
    )
  }

  const detail = q.data
  const job = detail?.job as
    | (TrainingJob & { spec?: { hyperparameters?: Record<string, unknown> } })
    | undefined

  if (!job)
    return (
      <BlueprintShell>
        <div className="p-4">
          <EmptyState
            illustration="training"
            title={t('trainingDetail.notFoundTitle')}
            description={t('trainingDetail.notFoundDesc')}
            action={
              <Link to="/training" className="inline-flex min-h-8 items-center rounded-full border border-enterprise-border px-4 text-xs font-medium tabular-nums text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('trainingDetail.backToTraining')}</Link>
            }
          />
        </div>
      </BlueprintShell>
    )

  const { count: resumeSpent, limit: resumeCeiling, resumedFrom } = job.resume
  const detailsPayload = detail

  const canResumeNow = job.state === 'failed' && resumeSpent < resumeCeiling
  const failureKind = classifyTrainingFailure(job.error)
  const jobProjectId = (job as unknown as { projectId?: string | null }).projectId ?? null
  const retrainTo = `/training?new=1&modelId=${encodeURIComponent(String(job.baseModelId))}&datasetId=${encodeURIComponent(String(job.datasetId))}${jobProjectId ? `&projectId=${encodeURIComponent(jobProjectId)}` : ''}`
  const resumeTitle = canResumeNow
    ? t('trainingDetail.retryFromCheckpoint')
    : t('trainingDetail.resumeLimit', { current: resumeSpent, max: resumeCeiling })

  const specHyper = job.spec?.hyperparameters
  const jobHyper = job.hyperparameters
  const hyper: Record<string, unknown> | null = hasEntries(specHyper)
    ? specHyper
    : hasEntries(jobHyper)
      ? jobHyper
      : null

  const idStr = String(job.id)
  const outputVersionIdStr = job.outputVersionId ? String(job.outputVersionId) : ''
  const canCancel = TRAINING_CANCELLABLE_STATES.has(job.state)
  const jobQuote = job.quote ?? null
  const currentStage = TRAINING_STEPPER_FLOW.findIndex(s => s === job.state)

  const baseModelName = modelsQ.data?.models.find((m) => m.id === job.baseModelId)?.name?.trim()
  const baseVersionDisplay = versionDisplayMap.get(String(job.baseVersionId))
  const outputVersionDisplay = outputVersionIdStr ? versionDisplayMap.get(outputVersionIdStr) : undefined

  const metaItems: DetailItem[] = [
    {
      key: 'baseModelId',
      label: t('trainingDetail.label.baseModelId'),
      value: baseModelName ? (
        <span className="inline-flex flex-wrap items-center gap-2">
          <span>{baseModelName}</span>
          <CopyableId id={job.baseModelId} len={12} />
        </span>
      ) : (
        <CopyableId id={job.baseModelId} len={12} />
      ),
    },
    {
      key: 'baseVersionId',
      label: t('trainingDetail.label.baseVersionId'),
      value: baseVersionDisplay ? (
        <span className="inline-flex flex-wrap items-center gap-2">
          <span>{baseVersionDisplay}</span>
          <CopyableId id={job.baseVersionId} len={12} />
        </span>
      ) : (
        <CopyableId id={job.baseVersionId} len={12} />
      ),
    },
    { key: 'datasetId', label: t('trainingDetail.label.datasetId'), value: <CopyableId id={job.datasetId} len={12} /> },
    { key: 'method', label: t('trainingDetail.label.method'), value: String(job.method) },
    { key: 'sourceJobId', label: t('trainingDetail.label.sourceJobId'), value: <CopyableId id={resumedFrom ?? ''} len={12} /> },
    {
      key: 'outputVersionId',
      label: t('trainingDetail.label.outputVersionId'),
      value: job.outputVersionId ? (
        <span className="inline-flex flex-wrap items-center gap-2">
          <CopyableId id={outputVersionIdStr} len={12} />
          {job.state === 'completed' && (
            <Link to={`/models/${job.baseModelId}`} className="rounded-full border border-enterprise-border bg-enterprise-surface px-2 py-0.5 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('trainingDetail.viewModelLineage')}</Link>
          )}
        </span>
      ) : (
        <span className="text-enterprise-muted">{t('trainingDetail.nullUntilCompleted')}</span>
      ),
    },
    { key: 'resumeCount', label: t('trainingDetail.label.resumeCount'), value: <span className="tabular-nums">{resumeSpent}/{resumeCeiling}</span> },
    {
      key: 'timestamps',
      label: t('trainingDetail.label.created___updated'),
      value: (
        <span className="tabular-nums">
          <span title={String(job.createdAt)}>{formatDateLocale(job.createdAt, locale)}</span>
          {' / '}
          <span title={String(job.updatedAt)}>{formatDateLocale(job.updatedAt, locale)}</span>
        </span>
      ),
    },
  ]
  if (job.error) {
    metaItems.push({
      key: 'error',
      label: t('trainingDetail.label.error'),
      value: <span className="break-all text-enterprise-danger">{t('trainingDetail.unknownFailure')}</span>,
    })
  }

  return (
    <BlueprintShell className="2xl:max-w-none">
      <div className="workflow-detail">
        <div className="workflow-title flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <Link to="/training" aria-label={t('trainingDetail.backToTraining')} className="inline-flex h-11 min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />{t('trainingDetail.backToTraining')}</Link>
          <div className="min-w-0">
            <p className="text-eyebrow uppercase text-enterprise-subtle">{t('trainingDetail.trainingJob')}</p>
            <div className="flex items-center gap-1">
              <h1 className="min-w-0 break-words font-bold text-enterprise-text">{baseModelName ?? shortId(job.baseModelId)} · {t(`training.methods.${job.method}`, { defaultValue: job.method })}</h1>
              <CopyableId id={idStr} len={12} />
            </div>
          </div>
          {(() => {
            const h = humanStateLabel(job.state, { t, domain: 'training' })
            return (
              <Badge variant={stateBadge(job.state)} className="whitespace-nowrap font-mono text-xs tabular-nums" title={job.state}>{h.label}</Badge>
            )
          })()}
          <span className="ml-auto inline-flex flex-wrap items-center gap-2">
            {job.state === 'completed' && outputVersionIdStr ? (
              <Link
                to={`${compareOutputUrl(outputVersionIdStr, job.baseVersionId, job)}&scorer=exact_match`}
                className="inline-flex h-8 items-center rounded-control bg-enterprise-indigo px-3.5 text-xs font-medium text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('consoleUx.handoff.compareVsBase')}
              </Link>
            ) : null}
            {job.state === 'completed' && outputVersionIdStr ? (
              <Link
                to={deployVersionUrl(job.baseModelId, outputVersionIdStr, job)}
                className="inline-flex h-8 items-center rounded-full border border-enterprise-indigo bg-enterprise-surface px-3.5 text-xs font-medium text-enterprise-indigo hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('consoleUx.handoff.deployOutput')}
              </Link>
            ) : null}
            <Link
              to={`/observability?tab=inspect&jobId=${encodeURIComponent(idStr)}`}
              className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('consoleUx.handoff.inspectInObs')}
            </Link>
            <Button type="button" variant="outline" size="sm" onClick={() => void q.refetch()}>{t('trainingDetail.refresh')}</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => void copyText(idStr)}>{t('trainingDetail.copyJobId')}</Button>
            {canCancel && (
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirmCancelId(idStr)}>{t('training.list.cancel')}</Button>
            )}
            {job.state === 'failed' && failureKind === 'oom' && (
              <Link
                to={retrainTo}
                className="inline-flex min-h-8 items-center rounded-full bg-enterprise-indigo px-4 text-xs font-medium text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
              >
                {t('trainingDetail.recovery.retrain')}
              </Link>
            )}
            {job.state === 'failed' && failureKind === 'quota' && (
              <Link
                to="/billing"
                className="inline-flex min-h-8 items-center rounded-full bg-enterprise-indigo px-4 text-xs font-medium text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
              >
                {t('trainingDetail.recovery.goBilling')}
              </Link>
            )}
            {job.state === 'failed' && !canResumeNow && failureKind !== 'oom' && failureKind !== 'quota' && (
              <Link
                to={retrainTo}
                className="inline-flex min-h-8 items-center rounded-full bg-enterprise-indigo px-4 text-xs font-medium text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
              >
                {t('trainingDetail.recovery.retrain')}
              </Link>
            )}
            {job.state === 'failed' && (
              <>
                {canResumeNow && (
                  <Button type="button" size="sm" variant={failureKind === 'oom' || failureKind === 'quota' ? 'outline' : 'default'} loading={resume.isPending} title={resumeTitle} onClick={() => setConfirmResumeId(idStr)}>{t('trainingDetail.resume')}</Button>
                )}
                <Badge variant="outline" className="font-mono text-xs tabular-nums">{resumeSpent}/{resumeCeiling}</Badge>
              </>
            )}
          </span>
        </div>

        <section className="training-progress" aria-label={t('trainingDetail.stageTitle')}>
          {job.state === 'failed' ? (
            <>
              <FailureRecoveryPanel kind={failureKind} canResumeNow={canResumeNow} baseModelId={job.baseModelId} datasetId={job.datasetId} projectId={jobProjectId} />
              {!canResumeNow && <p>{t('trainingDetail.recovery.resumeLimitLine', { current: resumeSpent, max: resumeCeiling })}</p>}
            </>
          ) : job.state === 'cancelled' || job.state === 'cancelling' ? (
            <p role="status">{t(job.state === 'cancelled' ? 'trainingDetail.cancelledNote' : 'trainingDetail.cancellingNote')}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-enterprise-text">{t('trainingDetail.stageTitle')}</h2>
                {isTrainingActive(job.state) && <span>{t('trainingDetail.stageDesc')}</span>}
              </div>
              <ol className="training-stages">
                {TRAINING_STEPPER_FLOW.map((stage, index) => (
                  <li key={stage} aria-current={stage === job.state ? 'step' : undefined} data-past={index < currentStage}>
                    <span aria-hidden="true">{index + 1}</span>{t(`trainingDetail.flow.${stage}`)}
                  </li>
                ))}
              </ol>
              {job.state === 'completed' && outputVersionIdStr && (
                <div className="flex flex-wrap items-center gap-3">
                  <p>{t('trainingDetail.evalPairLine', { base: baseVersionDisplay ?? shortId(String(job.baseVersionId)), candidate: outputVersionDisplay ?? shortId(outputVersionIdStr) })}</p>
                  <p>{t('trainingDetail.evalHoldoutHint')}</p>
                </div>
              )}
            </>
          )}
        </section>

        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('trainingDetail.metaTitle')}</h2>
              <p className="text-xs leading-4 text-enterprise-muted">{t('trainingDetail.metaDesc', { ms: TRAINING_POLL_MS })}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface px-4 py-1">
            <DetailList items={metaItems} />
          </BlueprintGridCell>
          {hyper && (
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <h3 className="mb-2 text-sm font-semibold text-enterprise-text">{t('trainingDetail.hyperparameters')}</h3>
              <DetailList items={Object.entries(hyper).map(([k, v]) => ({ key: k, label: k, value: String(v) }))} />
            </BlueprintGridCell>
          )}
          {jobQuote && (
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <h3 className="mb-2 text-sm font-semibold text-enterprise-text">{t('trainingDetail.quote.title')}</h3>
              <DetailList
                items={[
                  { key: 'quotePrice', label: t('trainingDetail.quote.price'), value: <span className="font-mono tabular-nums">{formatPrice(jobQuote.priceCents / 100, { locale })}</span> },
                  { key: 'quoteChargedOn', label: t('trainingDetail.quote.chargedOn'), value: t(jobQuote.chargedOn === 'reserved_window' ? 'trainingDetail.quote.chargedOnReserved' : 'trainingDetail.quote.chargedOnCompletion') },
                  { key: 'quoteWall', label: t('trainingDetail.quote.expectedWall'), value: t('trainingDetail.quote.expectedWallValue', { minutes: Math.max(1, Math.round(jobQuote.expectedWallSeconds / 60)) }) },
                  { key: 'quoteTokens', label: t('trainingDetail.quote.datasetTokens'), value: <span className="font-mono tabular-nums">{jobQuote.datasetTokens} · {t(jobQuote.tokensMethod === 'sampled' ? 'trainingDetail.quote.tokensSampled' : 'trainingDetail.quote.tokensHeuristic')}</span> },
                  { key: 'quoteEpochs', label: t('trainingDetail.quote.epochs'), value: <span className="font-mono tabular-nums">{jobQuote.epochs}</span> },
                ]}
              />
            </BlueprintGridCell>
          )}
          {err && (
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <JobErrorHint err={err} isQuotaError={isQuotaError} isUpstreamUnreachable={isUpstreamUnreachable} baseModelId={job.baseModelId} />
            </BlueprintGridCell>
          )}
        </BlueprintGrid>

        <div className="px-0 py-2">
          <JsonViewer data={detailsPayload} title={t('trainingDetail.rawTitle')} variant="reference" collapsedLabel={t('trainingDetail.rawCollapsedLabel')} />
        </div>

        <ConfirmDialog
          open={!!confirmCancelId}
          onOpenChange={(open) => {
            if (!open) setConfirmCancelId(null)
          }}
          title={t('training.confirm.cancelTitle')}
          description={t('training.confirm.cancelDesc', { id: confirmCancelId ?? '' })}
          confirmText={t('training.confirm.confirmText', { id: shortId(confirmCancelId) })}
          cancelText={t('training.confirm.cancelText')}
          variant="destructive"
          requirePhrase={CONFIRM_TOKEN.cancel}
          loading={cancel.isPending}
          onConfirm={() => {
            if (confirmCancelId) cancel.mutate(confirmCancelId)
            setConfirmCancelId(null)
          }}
          onCancel={() => setConfirmCancelId(null)}
        />
        <ConfirmDialog
          open={!!confirmResumeId}
          onOpenChange={(open) => {
            if (!open) setConfirmResumeId(null)
          }}
          title={t('trainingDetail.resumeConfirmTitle')}
          description={[t('trainingDetail.resumeConfirmDesc', { current: resumeSpent, max: resumeCeiling }), failureKind === 'oom' || failureKind === 'quota' ? t('trainingDetail.resumeConfirmServerDecides') : null].filter(Boolean).join(' ')}
          confirmText={t('trainingDetail.resume')}
          cancelText={t('common.cancel')}
          variant="default"
          loading={resume.isPending}
          onConfirm={() => {
            if (confirmResumeId) resume.mutate(confirmResumeId)
            setConfirmResumeId(null)
          }}
          onCancel={() => setConfirmResumeId(null)}
        />
      </div>
    </BlueprintShell>
  )
}
