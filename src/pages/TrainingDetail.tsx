import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { trainingKeys, fetchTrainingJob, resumeTrainingJob, cancelTrainingJob } from '@/lib/resources/training'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import { Skeleton } from '@/components/ui/skeleton'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { copyText, formatDateTimeLocale, shortId } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { ChevronLeft, ChevronRight } from '@/components/ui/icon'
import { CopyableId } from '@/components/CopyableId'
import { DetailList, type DetailItem } from '@/components/DetailList'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell } from '@/components/blueprint'
import type { TrainingJob } from '@/types/api'
import { isTrainingActive, TRAINING_ACTIVE_STATES, TRAINING_CANCELLABLE_STATES, TRAINING_STEPPER_FLOW } from '@/lib/states'
import { TRAINING_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'

export function TrainingDetail() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { id } = useParams<{ id: string }>()
  const { activeOrgId, orgs, error: orgsError, refresh: refreshOrgs } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()

  // GET /training/jobs/:id → { job, progress, status } — the fetcher returns the
  // whole multi-part payload; job fields render below and the raw viewer keeps
  // every sibling.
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

  const resumeMut = useOrgMutation(
    (orgId) => resumeTrainingJob(orgId, id ?? ''),
    {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: trainingKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('training.toast.resumedTitle') })
      },
      onError: (e) => {
        const msg = formatApiError(e, t('training.toast.resumeFailed'))
        toast({ variant: 'error', title: t('training.toast.resumeFailed'), description: msg })
      },
    },
  )

  const [confirmCancel, setConfirmCancel] = useState(false)
  const cancelMut = useOrgMutation(
    (orgId) => cancelTrainingJob(orgId, id ?? ''),
    {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: trainingKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('training.toast.cancelledTitle'), description: t('training.toast.cancelledDesc') })
      },
      onError: (e) => {
        const msg = formatApiError(e, t('training.toast.cancelFailed'))
        toast({ variant: 'error', title: t('training.toast.cancelFailed'), description: msg })
      },
    },
  )

  // Org list fetch failed with nothing usable cached — retry before any
  // org-scoped content; a stale-but-usable orgs list is not blocked.
  if (!activeOrgId || (orgsError && orgs.length === 0))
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
            <h1 className="text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-enterprise-text text-balance">{t('trainingDetail.trainingJob')}</h1>
          </div>
          {orgsError ? (
            <ListError message={orgsError} onRetry={refreshOrgs} className="m-4" />
          ) : (
          <EmptyState
            illustration="training"
            title={t('trainingDetail.noOrgTitle')}
            description={t('trainingDetail.noOrgDesc')}
            action={
              <Button
                type="button"
                variant="outline"
                className="min-h-9 rounded-full px-4 text-xs font-medium"
                onClick={() => window.dispatchEvent(new CustomEvent('togence:open-org-picker'))}
              >
                {t('common.selectOrg')}
              </Button>
            }
          />
          )}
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
    const msg = formatApiError(q.error, t('trainingDetail.failedTitle'))
    return (
      <BlueprintShell>
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="text-sm font-medium text-enterprise-text">{t('trainingDetail.failedTitle')}</p>
          <p className="mt-1 font-mono text-xs break-all leading-5 text-enterprise-muted">{msg}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => q.refetch()} className="inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('common.retry')}</button>
            <Link to="/training" className="inline-flex min-h-8 items-center rounded-full border border-enterprise-border px-4 text-xs font-medium tabular-nums text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('trainingDetail.backToTraining')}</Link>
          </div>
        </div>
      </BlueprintShell>
    )
  }

  const detail = q.data
  const job = detail?.job as
    | (TrainingJob & {
        sourceJobId?: string | null
        resumeCount?: number
        spec?: Record<string, unknown> & { sourceJobId?: string; resumeCount?: number; maxResumeCount?: number; hyperparameters?: Record<string, unknown> }
        hyperparameters?: Record<string, unknown>
      } & Record<string, unknown>)
    | undefined

  if (!job)
    return (
      <BlueprintShell>
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="text-sm font-medium text-enterprise-text">{t('trainingDetail.notFoundTitle')}</p>
          <p className="mt-1 text-xs text-enterprise-muted">{t('trainingDetail.notFoundDesc')}</p>
          <Link to="/training" className="mt-3 inline-flex min-h-8 items-center rounded-full border border-enterprise-border px-4 text-xs font-medium tabular-nums text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('trainingDetail.backToTraining')}</Link>
        </div>
      </BlueprintShell>
    )

  const sourceJobId =
    (job.sourceJobId as string | null | undefined) ??
    (job.spec?.sourceJobId as string | undefined) ??
    (job.spec as Record<string, unknown> | undefined)?.['sourceJobId'] as string | undefined ??
    null
  const resumeCount =
    (job.resumeCount as number | undefined) ??
    (job.spec?.resumeCount as number | undefined) ??
    (job.spec as Record<string, unknown> | undefined)?.['resumeCount'] as number | undefined ??
    null
  const detailsPayload = detail

  const isOom = Boolean(job.error && /OOM|out of memory/i.test(String(job.error)))
  const specMax = (job.spec as Record<string, unknown> | undefined)?.['maxResumeCount'] as number | undefined
  const specMax2 = (job.spec as Record<string, unknown> | undefined)?.['maxResume'] as number | undefined
  const maxResume = Number(specMax ?? specMax2 ?? 3)
  const resumeCountNum = Number(resumeCount ?? 0)
  const canResumeNow = job.state === 'failed' && !isOom && resumeCountNum < maxResume
  const resumeTitle = isOom
    ? t('trainingDetail.oomNonRecoverable')
    : resumeCountNum >= maxResume
      ? t('trainingDetail.resumeLimit', { current: resumeCountNum, max: maxResume })
      : canResumeNow
        ? t('trainingDetail.retryFromCheckpoint')
        : ''
  let hyper: Record<string, unknown> | null = null
  const h1 = (job.spec as Record<string, unknown> | undefined)?.hyperparameters as Record<string, unknown> | undefined
  const h2 = (job as unknown as Record<string, unknown>).hyperparameters as Record<string, unknown> | undefined
  if (h1 && typeof h1 === 'object' && !Array.isArray(h1) && Object.keys(h1).length > 0) {
    hyper = h1
  } else if (h2 && typeof h2 === 'object' && !Array.isArray(h2) && Object.keys(h2).length > 0) {
    hyper = h2
  } else {
    const specRec = job.spec as Record<string, unknown> | undefined
    if (specRec && typeof specRec === 'object' && !Array.isArray(specRec)) {
      const knownNotHyper: Record<string, true> = {
        baseModelId: true,
        baseVersionId: true,
        datasetId: true,
        method: true,
        gpuType: true,
        gpuCount: true,
        sourceJobId: true,
        resumeCount: true,
        maxResumeCount: true,
        maxResume: true,
        hyperparameters: true,
      }
      const entries = Object.entries(specRec)
      const filtered = entries.filter(([k]) => !knownNotHyper[k])
      if (entries.length > 0) {
        if (filtered.length === entries.length && entries.length > 0) {
          const hyperLikeKeys = ['learning_rate', 'lr', 'epochs', 'batch_size', 'batchSize', 'weight_decay', 'warmup', 'lora_r', 'lora_alpha', 'dropout', 'max_steps', 'gradient_accumulation']
          const hasHyperLike = entries.some(([k]) => hyperLikeKeys.includes(k) || k.includes('rate') || k.includes('epoch') || k.includes('batch'))
          if (hasHyperLike || entries.length <= 6) {
            hyper = specRec
          }
        } else if (filtered.length > 0) {
          hyper = Object.fromEntries(filtered) as Record<string, unknown>
          if (Object.keys(hyper).length === 0) hyper = null
        }
      }
      if (hyper === specRec) {
        const hasKnown = Object.keys(specRec).some((k) => !!knownNotHyper[k])
        if (hasKnown) {
          const f = Object.fromEntries(Object.entries(specRec).filter(([k]) => !knownNotHyper[k]))
          hyper = Object.keys(f).length > 0 ? f : null
        }
      }
    }
  }
  if (hyper && (typeof hyper !== 'object' || Array.isArray(hyper) || Object.keys(hyper).length === 0)) hyper = null

  const idStr = String(job.id)
  const outputVersionIdStr = job.outputVersionId ? String(job.outputVersionId) : ''
  const isPolling = isTrainingActive(job.state)
  const canCancel = TRAINING_CANCELLABLE_STATES.has(job.state)

  const metaItems: DetailItem[] = [
    { key: 'baseModelId', label: t('trainingDetail.label.baseModelId'), value: <CopyableId id={job.baseModelId} len={12} /> },
    { key: 'baseVersionId', label: t('trainingDetail.label.baseVersionId'), value: <CopyableId id={job.baseVersionId} len={12} /> },
    { key: 'datasetId', label: t('trainingDetail.label.datasetId'), value: <CopyableId id={job.datasetId} len={12} /> },
    { key: 'method', label: t('trainingDetail.label.method'), value: String(job.method) },
    { key: 'gpu', label: t('trainingDetail.label.gpuType_x_count'), value: `${job.gpuType} × ${job.gpuCount}` },
    { key: 'sourceJobId', label: t('trainingDetail.label.sourceJobId'), value: <CopyableId id={sourceJobId ?? ''} len={12} /> },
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
    { key: 'resumeCount', label: t('trainingDetail.label.resumeCount'), value: <span className="tabular-nums">{resumeCount != null ? `${resumeCountNum}/${maxResume}` : '—'}</span> },
    {
      key: 'timestamps',
      label: t('trainingDetail.label.created___updated'),
      value: (
        <span className="tabular-nums">
          <span title={String(job.createdAt)}>{formatDateTimeLocale(job.createdAt, locale)}</span>
          {' / '}
          <span title={String(job.updatedAt)}>{formatDateTimeLocale(job.updatedAt, locale)}</span>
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
            <p className="text-[11px] font-normal uppercase tracking-[0.16em] text-enterprise-subtle">{t('trainingDetail.trainingJob')}</p>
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
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirmCancel(true)}>{t('training.list.cancel')}</Button>
            )}
            {job.state === 'failed' && (
              <>
                <Button type="button" size="sm" loading={resumeMut.isPending} disabled={!canResumeNow} title={resumeTitle} onClick={() => void resumeMut.mutateAsync()}>{t('trainingDetail.resume')}</Button>
                <Badge variant="outline" className="font-mono text-xs tabular-nums">{resumeCountNum}/{maxResume}</Badge>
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
                      <Badge variant={stateBadge(s)} className={`font-mono text-xs tabular-nums ${isCurrent ? (isCompleted ? 'bg-enterprise-indigo text-enterprise-text border-transparent' : 'bg-enterprise-indigo text-enterprise-text border-transparent') : ''}`} aria-current={isCurrent ? 'step' : undefined}>{t(`trainingDetail.flow.${s}`, { defaultValue: s })}</Badge>
                      {idx < TRAINING_STEPPER_FLOW.length - 1 && <span className="text-xs text-enterprise-muted" aria-hidden="true">→</span>}
                    </span>
                  )
                })}
                <span className="mx-1 hidden h-px w-6 bg-enterprise-border sm:inline-block" aria-hidden="true" />
                <Badge variant={stateBadge('failed')} className={`font-mono text-xs tabular-nums ${job.state === 'failed' ? 'bg-enterprise-indigo text-enterprise-text border-transparent' : ''}`} aria-current={job.state === 'failed' ? 'step' : undefined}>{t('trainingDetail.flow.failed', { defaultValue: 'failed' })}</Badge>
                <span className="text-xs text-enterprise-muted">{t('trainingDetail.terminal')}</span>
                <span className="mx-1 hidden h-px w-6 bg-enterprise-border sm:inline-block" aria-hidden="true" />
                <Badge variant={stateBadge('cancelling')} className={`font-mono text-xs tabular-nums ${job.state === 'cancelling' ? 'bg-enterprise-indigo text-enterprise-text border-transparent' : ''}`} aria-current={job.state === 'cancelling' ? 'step' : undefined}>{t('trainingDetail.flow.cancelling', { defaultValue: 'cancelling' })}</Badge>
                <span className="text-xs text-enterprise-muted" aria-hidden="true">→</span>
                <Badge variant={stateBadge('cancelled')} className={`font-mono text-xs tabular-nums ${job.state === 'cancelled' ? 'bg-enterprise-indigo text-enterprise-text border-transparent' : ''}`} aria-current={job.state === 'cancelled' ? 'step' : undefined}>{t('trainingDetail.flow.cancelled', { defaultValue: 'cancelled' })}</Badge>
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
          {(resumeMut.isError || cancelMut.isError) && (
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <p className="font-mono text-xs break-all text-enterprise-danger">
                {resumeMut.isError ? formatApiError(resumeMut.error, t('training.toast.resumeFailed')) : formatApiError(cancelMut.error, t('training.toast.cancelFailed'))}
              </p>
            </BlueprintGridCell>
          )}
        </BlueprintGrid>

        <div className="px-0 py-2">
          <JsonViewer data={detailsPayload} title={t('trainingDetail.rawTitle')} defaultCollapsed variant="reference" collapsedLabel={t('trainingDetail.rawCollapsedLabel')} />
        </div>

        <ConfirmDialog
          open={confirmCancel}
          onOpenChange={setConfirmCancel}
          title={t('training.confirm.cancelTitle')}
          description={t('training.confirm.cancelDesc', { id: idStr })}
          confirmText={t('training.confirm.confirmText')}
          cancelText={t('training.confirm.cancelText')}
          variant="destructive"
          loading={cancelMut.isPending}
          onConfirm={() => {
            cancelMut.mutate()
            setConfirmCancel(false)
          }}
          onCancel={() => setConfirmCancel(false)}
        />
      </div>
    </BlueprintShell>
  )
}
