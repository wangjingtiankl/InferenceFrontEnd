import { useParams, Link } from 'react-router-dom'
import { useOrgGuard } from '@/components/OrgGuard'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgQuery } from '@/lib/queries'
import { trainingKeys, fetchTrainingJob } from '@/lib/resources/training'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, CONFIRM_TOKEN } from '@/components/ui/confirm-dialog'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { JsonViewer } from '@/components/JsonViewer'
import { copyText, formatDateLocale, shortId } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CopyableId } from '@/components/CopyableId'
import { DetailList, type DetailItem } from '@/components/DetailList'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import type { TrainingJob } from '@/types/api'
import { isTrainingActive, TRAINING_ACTIVE_STATES, TRAINING_CANCELLABLE_STATES, TRAINING_STEPPER_FLOW } from '@/lib/states'
import { TRAINING_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'
import { useJobActions } from './training/useJobActions'
import { JobErrorHint } from './training/JobErrorHint'

/** A map the UI can actually show: an object, not an array, at least one key. */
function hasEntries(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0
}

export function TrainingDetail() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { id } = useParams<{ id: string }>()
  const orgGuard = useOrgGuard({ titleKey: 'trainingDetail.noOrgTitle', descKey: 'trainingDetail.noOrgDesc', illustration: 'training' })

  // GET /training/jobs/:id answers `{ job }` (the progress face is
  // GET /observability/training/:jobId). The fetcher returns the payload whole
  // so the raw viewer below keeps whatever the mock inlines; nothing rendered
  // reads a sibling — see src/lib/resources/training.ts.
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

  // cancel/resume run through the shared actions module — same mutations and
  // hint classification as the training list: a resume failure renders the
  // wire's VERDICT through the error taxonomy (quota / non-recoverable / limit /
  // no-checkpoint), never a client-side guess over `job.error`. The resume
  // button's own gate is the published budget (job.resume), §6.2. The cancel
  // confirm dialog follows JobList's confirmCancelId flow.
  const { cancel, resume, err, isQuotaError, isUpstreamUnreachable, confirmCancelId, setConfirmCancelId } = useJobActions()

  if (orgGuard.state !== 'ready')
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <nav aria-label={t('common.breadcrumb')} className="flex flex-wrap items-center gap-1 border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-xs text-enterprise-muted">
            <Link to="/training" className="rounded-full px-1 py-0.5 hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('trainingDetail.breadcrumbTraining')}</Link>
            <span aria-hidden="true" className="text-enterprise-muted"><ChevronRight className="h-3 w-3" aria-hidden="true" /></span>
            <span aria-current="page" className="max-w-[28ch] truncate font-mono text-enterprise-text" title={id}>{id ?? '—'}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <Link to="/training" aria-label={t('trainingDetail.backToTraining')} className="inline-flex min-h-11 h-11 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none shrink-0"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />{t('trainingDetail.backToTraining')}</Link>
            <h1 className="text-h1 font-bold leading-none tracking-[-0.02em] text-enterprise-text text-balance">{t('trainingDetail.trainingJob')}</h1>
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
            className="inline-flex min-h-11 h-11 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none shrink-0"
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
  // ADR-0052 §the training face: the tenant's wire carries the JOB — the base,
  // the dataset, the method, the hyperparameters, and the DERIVED resume budget
  // (`TrainingJob.resume`, required in openapi.yaml): the exact pair POST
  // /training/jobs/{jobId}/resume admits against and refuses past (409
  // RESUME_LIMIT_EXCEEDED). The job row has never carried `sourceJobId` or
  // `resumeCount`, and the cap is the backend's config, not a client-side 3 —
  // a number the wire does not publish is a number the UI does not own
  // (ADR-0076). `spec` is the contract's loose map, widened only for the one
  // nested field the frozen spec view really carries.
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

  // The budget is the wire's derived pair (`job.resume`, ADR-0052 §the training
  // face), read once and named for what the console does with it. Destructured
  // rather than spelled `job.resume.count` inside the `t()` options below:
  // `src/i18n/count-keys.test.ts` treats any bare `count` token in a translation
  // call as a count-driven key, and this key's numbers are `current`/`max`.
  const { count: resumeSpent, limit: resumeCeiling, resumedFrom } = job.resume
  const detailsPayload = detail

  // The button's gate is the wire pair alone. Whether a failure can be resumed
  // at all is the backend's verdict, not a guess read out of `job.error`: an
  // OOM answers the attempt with 409 training-lifecycle.NON_RECOVERABLE_FAILURE
  // and the error taxonomy turns that code into the "not enough resources"
  // copy (and 409 RESUME_LIMIT_EXCEEDED / 404 CHECKPOINT_NOT_FOUND into theirs).
  const canResumeNow = job.state === 'failed' && resumeSpent < resumeCeiling
  const resumeTitle = canResumeNow
    ? t('trainingDetail.retryFromCheckpoint')
    : t('trainingDetail.resumeLimit', { current: resumeSpent, max: resumeCeiling })

  // Hyperparameters ride the frozen spec view (`spec.hyperparameters`) or the
  // job row's own field — nowhere the contract does not already say.
  const specHyper = job.spec?.hyperparameters
  const jobHyper = job.hyperparameters
  const hyper: Record<string, unknown> | null = hasEntries(specHyper)
    ? specHyper
    : hasEntries(jobHyper)
      ? jobHyper
      : null

  const idStr = String(job.id)
  const outputVersionIdStr = job.outputVersionId ? String(job.outputVersionId) : ''
  const isPolling = isTrainingActive(job.state)
  const canCancel = TRAINING_CANCELLABLE_STATES.has(job.state)

  const metaItems: DetailItem[] = [
    { key: 'baseModelId', label: t('trainingDetail.label.baseModelId'), value: <CopyableId id={job.baseModelId} len={12} /> },
    { key: 'baseVersionId', label: t('trainingDetail.label.baseVersionId'), value: <CopyableId id={job.baseVersionId} len={12} /> },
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
      value: <span className="break-all text-enterprise-danger">{String(job.error)}</span>,
    })
  }

  // Layout widens to 1650 at 2xl while BlueprintShell caps at 1280 — stretch the
  // shell at 2xl so the content column doesn't leave a dead band on the right.
  return (
    <BlueprintShell className="2xl:max-w-none">
      <div className="space-y-0">
        <nav aria-label={t('common.breadcrumb')} className="flex flex-wrap items-center gap-1 border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-xs text-enterprise-muted">
          <Link to="/training" className="rounded-full px-1 py-0.5 hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('trainingDetail.breadcrumbTraining')}</Link>
          <span aria-hidden="true" className="text-enterprise-muted"><ChevronRight className="h-3 w-3" aria-hidden="true" /></span>
          <span aria-current="page" className="max-w-[28ch] truncate font-mono text-enterprise-text" title={idStr}>{idStr.slice(0, 8)}…</span>
        </nav>

        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <Link to="/training" aria-label={t('trainingDetail.backToTraining')} className="inline-flex min-h-11 h-11 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none shrink-0"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />{t('trainingDetail.backToTraining')}</Link>
          <div className="min-w-0">
            <p className="text-eyebrow uppercase text-enterprise-subtle">{t('trainingDetail.trainingJob')}</p>
            <div className="flex items-center gap-1">
              <h1 className="min-w-0 break-all font-mono text-[clamp(1.25rem,2.5vw,1.75rem)] font-bold leading-tight tracking-[-0.02em] text-enterprise-text">{shortId(idStr)}</h1>
              <CopyableId id={idStr} len={12} />
            </div>
          </div>
          {(() => {
            const h = humanStateLabel(job.state, { t, domain: 'training' })
            return (
              <Badge variant={stateBadge(job.state)} className="font-mono text-xs tabular-nums whitespace-nowrap" title={job.state}>{h.label}</Badge>
            )
          })()}
          <span className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 text-xs tabular-nums text-enterprise-muted">
            <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo motion-safe:animate-pulse' : 'bg-enterprise-border'}`} />
            <span className="text-center">{isPolling ? t('training.polling', { ms: TRAINING_POLL_MS }) : t('training.pollingPaused')}</span>
          </span>
          <span className="sr-only" aria-live="polite" aria-atomic="true">{isPolling ? t('training.polling', { ms: TRAINING_POLL_MS }) : t('training.pollingPaused')}</span>
          {/* actions — 取消是危险动作，只走 ConfirmDialog；可取消窗口与列表行一致 */}
          <span className="inline-flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void q.refetch()}>{t('trainingDetail.refresh')}</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => void copyText(idStr)}>{t('trainingDetail.copyJobId')}</Button>
            {canCancel && (
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirmCancelId(idStr)}>{t('training.list.cancel')}</Button>
            )}
            {job.state === 'failed' && (
              <>
                <Button type="button" size="sm" loading={resume.isPending} disabled={!canResumeNow} title={resumeTitle} onClick={() => resume.mutate(idStr)}>{t('trainingDetail.resume')}</Button>
                <Badge variant="outline" className="font-mono text-xs tabular-nums">{resumeSpent}/{resumeCeiling}</Badge>
              </>
            )}
          </span>
        </div>

        {/* stage — lifecycle first: for an active job the progress/stage area is the
            headline, so it renders ahead of the ID metadata card */}
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('trainingDetail.stageTitle')}</h2>
              <p className="text-xs leading-4 text-enterprise-muted">{t('trainingDetail.stageDesc', { ms: TRAINING_POLL_MS, active: TRAINING_ACTIVE_STATES.join(' / ') })}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-3">
              <div className="text-xs font-medium tracking-wide text-enterprise-muted">{t('trainingDetail.mainFlow')}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {TRAINING_STEPPER_FLOW.map((s, idx) => {
                  const isCurrent = job.state === s
                  const isCompleted = s === 'completed'
                  return (
                    <span key={s} className="inline-flex items-center gap-1.5">
                      <Badge variant={stateBadge(s)} className={`font-mono text-xs tabular-nums ${isCurrent ? (isCompleted ? 'bg-enterprise-indigo text-enterprise-on-accent border-transparent' : 'bg-enterprise-indigo text-enterprise-on-accent border-transparent') : ''}`} aria-current={isCurrent ? 'step' : undefined}>{t(`trainingDetail.flow.${s}`, { defaultValue: s })}</Badge>
                      {idx < TRAINING_STEPPER_FLOW.length - 1 && <span className="text-xs text-enterprise-muted" aria-hidden="true">→</span>}
                    </span>
                  )
                })}
                <span className="mx-1 hidden h-px w-6 bg-enterprise-border sm:inline-block" aria-hidden="true" />
                <Badge variant={stateBadge('failed')} className={`font-mono text-xs tabular-nums ${job.state === 'failed' ? 'bg-enterprise-indigo text-enterprise-on-accent border-transparent' : ''}`} aria-current={job.state === 'failed' ? 'step' : undefined}>{t('trainingDetail.flow.failed', { defaultValue: 'failed' })}</Badge>
                <span className="text-xs text-enterprise-muted">{t('trainingDetail.terminal')}</span>
                <span className="mx-1 hidden h-px w-6 bg-enterprise-border sm:inline-block" aria-hidden="true" />
                <Badge variant={stateBadge('cancelling')} className={`font-mono text-xs tabular-nums ${job.state === 'cancelling' ? 'bg-enterprise-indigo text-enterprise-on-accent border-transparent' : ''}`} aria-current={job.state === 'cancelling' ? 'step' : undefined}>{t('trainingDetail.flow.cancelling', { defaultValue: 'cancelling' })}</Badge>
                <span className="text-xs text-enterprise-muted" aria-hidden="true">→</span>
                <Badge variant={stateBadge('cancelled')} className={`font-mono text-xs tabular-nums ${job.state === 'cancelled' ? 'bg-enterprise-indigo text-enterprise-on-accent border-transparent' : ''}`} aria-current={job.state === 'cancelled' ? 'step' : undefined}>{t('trainingDetail.flow.cancelled', { defaultValue: 'cancelled' })}</Badge>
                <span className="text-xs text-enterprise-muted">{t('trainingDetail.terminal')}</span>
              </div>
              <p className="text-xs leading-5 text-enterprise-muted">{t('trainingDetail.trainingProgressQueued')}</p>
              <p className="text-xs text-enterprise-muted">{t('trainingDetail.currentStatus')} <span className="font-semibold text-enterprise-indigo">{t(`training.states.${job.state}`, { defaultValue: job.state })}</span></p>
              <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3 text-xs leading-relaxed text-enterprise-muted">{t('trainingDetail.statusUpdates')} {job.state === 'failed' ? t('trainingDetail.canResume') : job.state === 'completed' ? t('trainingDetail.completedOk') : t('trainingDetail.inProgress')}</div>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>

        {/* meta — unified DetailList field table (label/value rows, IDs via CopyableId) */}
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
      </div>
    </BlueprintShell>
  )
}
