import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { formatDateTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { ChevronLeft, ChevronRight } from '@/components/ui/icon'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell, PricingRow } from '@/components/blueprint'
import type { TrainingJob } from '@/types/api'
import { TRAINING_POLL_MS } from '@/lib/constants'
import { useTranslation } from 'react-i18next'

const ACTIVE_STATES = [
  'queued',
  'provisioning',
  'initializing',
  'running',
  'checkpointing',
  'finalizing',
  'cancelling',
] as const

const FLOW = [
  'queued',
  'provisioning',
  'initializing',
  'running',
  'checkpointing',
  'finalizing',
  'completed',
] as const

function CopyBtn({ value, label }: { value: string; label?: string }) {
  const { t } = useTranslation()
  if (!value || value === '—') return null
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard.writeText(String(value))}
      className="inline-flex h-6 shrink-0 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-1.5 text-[12px] font-medium leading-none text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
      title={label ? `${label}: ${value}` : value}
      aria-label={`${t('common.copy')} ${label ?? value}`}
    >
      {t('common.copy')}
    </button>
  )
}

export function TrainingDetail() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { id } = useParams<{ id: string }>()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()

  const q = useQuery({
    queryKey: ['training-job', id, activeOrgId],
    queryFn: () => apiFetch<TrainingJob>(`/training/jobs/${id}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    refetchInterval: (qq) => {
      const data = qq.state.data as TrainingJob | undefined
      const s = data?.state
      return s && (ACTIVE_STATES as readonly string[]).includes(s) ? TRAINING_POLL_MS : false
    },
  })

  const resumeMut = useMutation({
    mutationFn: () =>
      apiFetch(`/training/jobs/${id}/resume`, {
        method: 'POST',
        body: JSON.stringify({ orgId: activeOrgId }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['training-job', id, activeOrgId] })
      void qc.invalidateQueries({ queryKey: ['training-jobs'] })
      toast({ variant: 'success', title: t('training.toast.resumedTitle') })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : t('training.toast.resumeFailed')
      toast({ variant: 'error', title: t('training.toast.resumeFailed'), description: msg })
    },
  })

  if (!activeOrgId)
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <nav aria-label={t('common.breadcrumb')} className="flex flex-wrap items-center gap-1 border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-xs text-enterprise-muted">
            <Link to="/training" className="rounded-full px-1 py-0.5 hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('trainingDetail.breadcrumbTraining')}</Link>
            <span aria-hidden="true" className="text-enterprise-muted"><ChevronRight className="h-3 w-3" aria-hidden="true" /></span>
            <span aria-current="page" className="max-w-[28ch] truncate font-medium text-enterprise-text" title={id}>{id ?? '—'}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <Link to="/training" aria-label={t('trainingDetail.backToTraining')} className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none shrink-0"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />{t('trainingDetail.backToTraining')}</Link>
            <h1 className="font-mono text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-enterprise-text text-balance">{t('trainingDetail.trainingJob')}</h1>
          </div>
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
            <p className="font-mono text-sm font-medium text-enterprise-text">{t('trainingDetail.noOrgTitle')}</p>
            <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">{t('trainingDetail.noOrgDesc')}</p>
            <a href="/" className="mt-4 inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('trainingDetail.selectOrg')}</a>
          </div>
        </div>
      </BlueprintShell>
    )
  if (q.isLoading)
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <div className="flex items-center gap-2 font-mono text-xs text-enterprise-muted"><span className="h-3 w-3 animate-pulse rounded-full bg-enterprise-border motion-reduce:animate-none" />{t('trainingDetail.loadingJob')}</div>
        </div>
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          {[0, 1, 2].map((i) => (
            <BlueprintGridCell key={i} className="bg-enterprise-surface p-4"><div className="h-6 animate-pulse rounded-full bg-enterprise-border motion-reduce:animate-none" /></BlueprintGridCell>
          ))}
        </BlueprintGrid>
      </BlueprintShell>
    )
  if (q.isError) {
    const msg = q.error instanceof Error ? q.error.message : t('common.failed')
    return (
      <BlueprintShell>
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="font-mono text-sm font-medium text-enterprise-text">{t('trainingDetail.failedTitle')}</p>
          <p className="mt-1 font-mono text-xs break-all leading-5 text-enterprise-muted">{msg}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => q.refetch()} className="inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('common.retry')}</button>
            <Link to="/training" className="inline-flex min-h-8 items-center rounded-full bg-enterprise-inverse px-4 text-xs font-medium tabular-nums text-enterprise-on-inverse hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('trainingDetail.backToTraining')}</Link>
          </div>
        </div>
      </BlueprintShell>
    )
  }

  const rawWrapper = q.data as unknown as Record<string, unknown> | (TrainingJob & Record<string, unknown>) | undefined
  const isJobWrapper = !!rawWrapper && typeof rawWrapper === 'object' && 'job' in rawWrapper && !('state' in rawWrapper)
  const job = (isJobWrapper ? (rawWrapper as Record<string, unknown>).job : rawWrapper) as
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
          <p className="font-mono text-sm font-medium text-enterprise-text">{t('trainingDetail.notFoundTitle')}</p>
          <p className="mt-1 font-mono text-xs text-enterprise-muted">{t('trainingDetail.notFoundDesc')}</p>
          <Link to="/training" className="mt-3 inline-flex min-h-8 items-center rounded-full bg-enterprise-inverse px-4 text-xs font-medium tabular-nums text-enterprise-on-inverse hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('trainingDetail.backToTraining')}</Link>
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
  const rawProgress = isJobWrapper ? (rawWrapper as Record<string, unknown>).progress : undefined
  const rawStatus = isJobWrapper ? (rawWrapper as Record<string, unknown>).status : undefined
  const detailsPayload = {
    job,
    ...(rawProgress !== undefined ? { progress: rawProgress } : {}),
    ...(rawStatus !== undefined ? { status: rawStatus } : {}),
  }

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
  const baseModelIdStr = String(job.baseModelId ?? '—')
  const baseVersionIdStr = String(job.baseVersionId ?? '—')
  const datasetIdStr = String(job.datasetId ?? '—')
  const sourceJobIdStr = sourceJobId ? String(sourceJobId) : '—'
  const outputVersionIdStr = job.outputVersionId ? String(job.outputVersionId) : ''
  const isPolling = (ACTIVE_STATES as readonly string[]).includes(job.state)

  return (
    <BlueprintShell>
      <div className="space-y-0">
        <nav aria-label={t('common.breadcrumb')} className="flex flex-wrap items-center gap-1 border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-xs text-enterprise-muted">
          <Link to="/training" className="rounded-full px-1 py-0.5 hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('trainingDetail.breadcrumbTraining')}</Link>
          <span aria-hidden="true" className="text-enterprise-muted"><ChevronRight className="h-3 w-3" aria-hidden="true" /></span>
          <span aria-current="page" className="max-w-[28ch] truncate font-mono text-enterprise-text" title={idStr}>{idStr.slice(0, 8)}…</span>
        </nav>

        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <Link to="/training" aria-label={t('trainingDetail.backToTraining')} className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none shrink-0"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />{t('trainingDetail.backToTraining')}</Link>
          <h1 className="font-mono text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-enterprise-text text-balance">{t('trainingDetail.trainingJob')}</h1>
          <span className="inline-flex items-center gap-1.5">
            <span className="font-mono text-xs tabular-nums text-enterprise-muted break-all" title={idStr}>{idStr}</span>
            <CopyBtn value={idStr} label="job id" />
          </span>
          {(() => {
            const h = humanStateLabel(job.state, { t, domain: 'training' })
            return (
              <Badge variant={stateBadge(job.state) as never} className="font-mono text-xs tabular-nums" title={job.state}>{h.label}</Badge>
            )
          })()}
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 font-mono text-xs tabular-nums text-enterprise-muted">
            <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo motion-safe:animate-pulse' : 'bg-enterprise-border'}`} />
            <span className="min-w-[3ch] text-center">{isPolling ? t('common.live') : t('common.idle')}</span>
          </span>
          <span className="sr-only" aria-live="polite" aria-atomic="true">{isPolling ? t('training.polling', { ms: TRAINING_POLL_MS }) : t('training.pollingPaused')}</span>
        </div>

        {/* meta — blueprint grid with PricingRow density */}
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-enterprise-text">{t('trainingDetail.metaTitle')}</h2>
              <p className="text-xs leading-4 text-enterprise-muted">{t('trainingDetail.metaDesc', { ms: TRAINING_POLL_MS })}</p>
            </div>
          </BlueprintGridCell>
          <PricingRow title={t('trainingDetail.label.baseModelId')} description={baseModelIdStr} badge="ULID" />
          <BlueprintGridCell className="bg-enterprise-surface px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-enterprise-muted">{t('trainingDetail.label.baseModelId')}</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-enterprise-text"><span>{baseModelIdStr}</span><CopyBtn value={String(job.baseModelId ?? '')} label="baseModelId" /></span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-enterprise-muted">{t('trainingDetail.label.baseVersionId')}</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-enterprise-text"><span>{baseVersionIdStr}</span><CopyBtn value={String(job.baseVersionId ?? '')} label="baseVersionId" /></span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-enterprise-muted">{t('trainingDetail.label.datasetId')}</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-enterprise-text"><span>{datasetIdStr}</span><CopyBtn value={String(job.datasetId ?? '')} label="datasetId" /></span>
            </div>
          </BlueprintGridCell>
          <PricingRow title={t('trainingDetail.label.method')} description={String(job.method)} badge={String(job.method)} />
          <BlueprintGridCell className="bg-enterprise-surface px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-enterprise-muted">{t('trainingDetail.label.gpuType_x_count')}</span>
              <span className="font-mono text-xs tabular-nums text-enterprise-text">{job.gpuType} × {job.gpuCount}</span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-enterprise-muted">{t('trainingDetail.label.sourceJobId')}</span>
              {sourceJobId ? (<span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-enterprise-text"><span>{sourceJobIdStr}</span><CopyBtn value={String(sourceJobId)} label="sourceJobId" /></span>) : (<span className="font-mono text-xs text-enterprise-muted">—</span>)}
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-enterprise-muted">{t('trainingDetail.label.outputVersionId')}</span>
              {job.outputVersionId ? (
                <span className="inline-flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums break-all text-enterprise-text">
                  <span>{outputVersionIdStr}</span><CopyBtn value={outputVersionIdStr} label="outputVersionId" />
                  {job.state === 'completed' && (<Link to={`/models/${job.baseModelId}`} className="rounded-full border border-enterprise-border bg-enterprise-surface px-2 py-0.5 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('trainingDetail.viewModelLineage')}</Link>)}
                </span>
              ) : (<span className="font-mono text-xs text-enterprise-muted">{t('trainingDetail.nullUntilCompleted')}</span>)}
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-enterprise-muted">{t('trainingDetail.label.resumeCount')}</span>
              <span className="inline-flex items-center gap-2 font-mono text-xs tabular-nums text-enterprise-text"><span>{resumeCount ?? '—'}{resumeCount != null ? `  ${resumeCountNum}/${maxResume}` : ''}</span><Badge variant="outline" className="font-mono text-[12px] tabular-nums">{resumeCountNum}/{maxResume}</Badge></span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-enterprise-muted">{t('trainingDetail.label.created___updated')}</span>
              <span className="font-mono text-xs tabular-nums text-enterprise-text"><span title={String(job.createdAt)}>{formatDateTimeLocale(job.createdAt, locale)}</span>{' / '}<span title={String(job.updatedAt)}>{formatDateTimeLocale(job.updatedAt, locale)}</span></span>
            </div>
          </BlueprintGridCell>
          {job.error && (
            <BlueprintGridCell className="bg-enterprise-surface px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-enterprise-muted">{t('trainingDetail.label.error')}</span>
                <span className="max-w-[60ch] break-all font-mono text-xs text-enterprise-danger">{job.error}</span>
              </div>
            </BlueprintGridCell>
          )}
          {hyper && (
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <h3 className="mb-2 font-mono text-sm font-semibold text-enterprise-text">{t('trainingDetail.hyperparameters')}</h3>
              <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
                {Object.entries(hyper).map(([k, v]) => (
                  <PricingRow key={k} title={k} description={String(v)} />
                ))}
              </BlueprintGrid>
            </BlueprintGridCell>
          )}
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void q.refetch()} className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('trainingDetail.refresh')}</button>
              <button onClick={() => void navigator.clipboard.writeText(idStr)} className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none">{t('trainingDetail.copyJobId')}</button>
              {job.state === 'failed' && (
                <span className="inline-flex items-center gap-2">
                  <Button size="sm" loading={resumeMut.isPending} disabled={!canResumeNow} title={resumeTitle} onClick={() => void resumeMut.mutateAsync()} className="rounded-full focus-visible:ring-enterprise-indigo">{t('trainingDetail.resume')}</Button>
                  <Badge variant="outline" className="font-mono text-[12px] tabular-nums">{resumeCountNum}/{maxResume}</Badge>
                </span>
              )}
            </div>
            {resumeMut.isError ? (<p className="mt-2 font-mono text-xs break-all text-enterprise-danger">{resumeMut.error instanceof Error ? resumeMut.error.message : t('training.toast.resumeFailed')}</p>) : null}
          </BlueprintGridCell>
        </BlueprintGrid>

        {/* stage — blueprint grid */}
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-enterprise-text">{t('trainingDetail.stageTitle')}</h2>
              <p className="text-xs leading-4 text-enterprise-muted">{t('trainingDetail.stageDesc', { ms: TRAINING_POLL_MS, active: ACTIVE_STATES.join(' / ') })}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-3">
              <div className="text-xs font-medium tracking-wide text-enterprise-muted">{t('trainingDetail.mainFlow')}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {FLOW.map((s, idx) => {
                  const isCurrent = job.state === s
                  const isCompleted = s === 'completed'
                  return (
                    <span key={s} className="inline-flex items-center gap-1.5">
                      <Badge variant={stateBadge(s) as never} className={`font-mono text-xs tabular-nums ${isCurrent ? (isCompleted ? 'bg-enterprise-indigo text-enterprise-text border-transparent' : 'bg-enterprise-indigo text-enterprise-text border-transparent') : ''}`} aria-current={isCurrent ? 'step' : undefined}>{t(`trainingDetail.flow.${s}`, { defaultValue: s })}</Badge>
                      {idx < FLOW.length - 1 && <span className="text-xs text-enterprise-muted" aria-hidden="true">→</span>}
                    </span>
                  )
                })}
                <span className="mx-1 hidden h-px w-6 bg-enterprise-border sm:inline-block" aria-hidden="true" />
                <Badge variant={stateBadge('failed') as never} className={`font-mono text-xs tabular-nums ${job.state === 'failed' ? 'bg-enterprise-indigo text-enterprise-text border-transparent' : ''}`} aria-current={job.state === 'failed' ? 'step' : undefined}>{t('trainingDetail.flow.failed', { defaultValue: 'failed' })}</Badge>
                <span className="text-xs text-enterprise-muted">{t('trainingDetail.terminal')}</span>
                <span className="mx-1 hidden h-px w-6 bg-enterprise-border sm:inline-block" aria-hidden="true" />
                <Badge variant={stateBadge('cancelling') as never} className={`font-mono text-xs tabular-nums ${job.state === 'cancelling' ? 'bg-enterprise-indigo text-enterprise-text border-transparent' : ''}`} aria-current={job.state === 'cancelling' ? 'step' : undefined}>{t('trainingDetail.flow.cancelling', { defaultValue: 'cancelling' })}</Badge>
                <span className="text-xs text-enterprise-muted" aria-hidden="true">→</span>
                <Badge variant={stateBadge('cancelled') as never} className={`font-mono text-xs tabular-nums ${job.state === 'cancelled' ? 'bg-enterprise-indigo text-enterprise-text border-transparent' : ''}`} aria-current={job.state === 'cancelled' ? 'step' : undefined}>{t('trainingDetail.flow.cancelled', { defaultValue: 'cancelled' })}</Badge>
                <span className="text-xs text-enterprise-muted">{t('trainingDetail.terminal')}</span>
              </div>
              <p className="text-xs leading-5 text-enterprise-muted">{t('trainingDetail.trainingProgressQueued')}</p>
              <p className="text-xs text-enterprise-muted">{t('trainingDetail.currentStatus')} <span className="font-semibold text-enterprise-indigo">{t(`training.states.${job.state}`, { defaultValue: job.state })}</span></p>
              <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3 text-xs leading-relaxed text-enterprise-muted">{t('trainingDetail.statusUpdates')} {job.state === 'failed' ? t('trainingDetail.canResume') : job.state === 'completed' ? t('trainingDetail.completedOk') : t('trainingDetail.inProgress')}</div>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>

        <div className="px-0 py-2">
          <JsonViewer data={detailsPayload} title={t('trainingDetail.rawTitle')} defaultCollapsed variant="reference" collapsedLabel={t('trainingDetail.rawCollapsedLabel')} />
        </div>
      </div>
    </BlueprintShell>
  )
}
