import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { formatDateTime } from '@/lib/unwrap'
import { ChevronLeft, ChevronRight } from '@/components/ui/icon'
import { BlueprintShell, BlueprintGrid, BlueprintGridCell, PricingRow } from '@/components/blueprint'
import type { TrainingJob } from '@/types/api'
import { TRAINING_POLL_MS } from '@/lib/constants'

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
  if (!value || value === '—') return null
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard.writeText(String(value))}
      className="inline-flex h-6 shrink-0 items-center rounded-pill border border-line bg-surface px-1.5 text-[12px] font-medium leading-none text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom motion-reduce:transition-none"
      title={label ? `${label}: ${value}` : value}
      aria-label={`Copy ${label ?? value}`}
    >
      Copy
    </button>
  )
}

export function TrainingDetail() {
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
      toast({ variant: 'success', title: 'Job resumed' })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Resume failed'
      toast({ variant: 'error', title: 'Resume failed', description: msg })
    },
  })

  if (!activeOrgId)
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 border-b border-blueprint bg-surface-blueprint px-4 py-3 text-xs text-ink-muted">
            <Link to="/training" className="rounded-pill px-1 py-0.5 hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom">训练<span aria-hidden="true"> · </span>Training</Link>
            <span aria-hidden="true" className="text-ink-muted"><ChevronRight className="h-3 w-3" aria-hidden="true" /></span>
            <span aria-current="page" className="max-w-[28ch] truncate font-medium text-ink" title={id}>{id ?? '—'}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-3 border-b border-blueprint bg-surface-blueprint px-4 py-4">
            <Link to="/training" aria-label="返回训练列表" className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-pill border border-line bg-surface px-3 text-sm font-medium tabular-nums text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom motion-reduce:transition-none shrink-0"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />返回训练</Link>
            <h1 className="font-serif text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-ink text-balance">Training job</h1>
          </div>
          <div className="border border-dashed border-line-strong bg-surface-blueprint p-8 text-center">
            <p className="font-serif text-sm font-medium text-ink">No organization selected</p>
            <p className="mt-1 font-mono text-xs leading-5 text-ink-muted">Select an org to view this training job — every request is scoped by <code className="rounded-row bg-surface-sunken px-1 py-0.5 font-mono text-xs">?orgId=</code></p>
            <a href="/" className="mt-4 inline-flex min-h-9 items-center rounded-pill border border-line bg-surface px-4 text-xs font-medium tabular-nums text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom motion-reduce:transition-none">Select org</a>
          </div>
        </div>
      </BlueprintShell>
    )
  if (q.isLoading)
    return (
      <BlueprintShell>
        <div className="border-b border-blueprint bg-surface-blueprint px-4 py-4">
          <div className="flex items-center gap-2 font-mono text-xs text-ink-muted"><span className="h-3 w-3 animate-pulse rounded-pill bg-line motion-reduce:animate-none" />Loading job…</div>
        </div>
        <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
          {[0, 1, 2].map((i) => (
            <BlueprintGridCell key={i} className="bg-surface-blueprint p-4"><div className="h-6 animate-pulse rounded-row bg-surface-sunken motion-reduce:animate-none" /></BlueprintGridCell>
          ))}
        </BlueprintGrid>
      </BlueprintShell>
    )
  if (q.isError) {
    const msg = q.error instanceof Error ? q.error.message : 'Failed'
    return (
      <BlueprintShell>
        <div className="border border-dashed border-line-strong bg-surface-blueprint p-6 text-center">
          <p className="font-serif text-sm font-medium text-ink">Failed to load training job</p>
          <p className="mt-1 font-mono text-xs break-all leading-5 text-ink-muted">{msg}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => q.refetch()} className="inline-flex min-h-8 items-center rounded-pill border border-line bg-surface px-4 text-xs font-medium tabular-nums text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom motion-reduce:transition-none">Retry</button>
            <Link to="/training" className="inline-flex min-h-8 items-center rounded-pill bg-ink px-4 text-xs font-medium tabular-nums text-white hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom motion-reduce:transition-none">Back to Training</Link>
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
        <div className="border border-dashed border-line-strong bg-surface-blueprint p-6 text-center">
          <p className="font-serif text-sm font-medium text-ink">Training job not found</p>
          <p className="mt-1 font-mono text-xs text-ink-muted">The job id could not be resolved — check the URL or return to the queue.</p>
          <Link to="/training" className="mt-3 inline-flex min-h-8 items-center rounded-pill bg-ink px-4 text-xs font-medium tabular-nums text-white hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom motion-reduce:transition-none">Back to Training</Link>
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
    ? 'OOM is non-recoverable — cannot resume'
    : resumeCountNum >= maxResume
      ? `Resume limit ${resumeCountNum}/${maxResume} reached`
      : canResumeNow
        ? 'Retry from last checkpoint'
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
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 border-b border-blueprint bg-surface-blueprint px-4 py-3 text-xs text-ink-muted">
          <Link to="/training" className="rounded-pill px-1 py-0.5 hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom">训练<span aria-hidden="true"> · </span>Training</Link>
          <span aria-hidden="true" className="text-ink-muted"><ChevronRight className="h-3 w-3" aria-hidden="true" /></span>
          <span aria-current="page" className="max-w-[28ch] truncate font-mono text-ink" title={idStr}>{idStr.slice(0, 8)}…</span>
        </nav>

        <div className="flex flex-wrap items-center gap-3 border-b border-blueprint bg-surface-blueprint px-4 py-4">
          <Link to="/training" aria-label="返回训练列表" className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-pill border border-line bg-surface px-3 text-sm font-medium tabular-nums text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom motion-reduce:transition-none shrink-0"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />返回训练</Link>
          <h1 className="font-serif text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-ink text-balance">Training job</h1>
          <span className="inline-flex items-center gap-1.5">
            <span className="font-mono text-xs tabular-nums text-ink-muted break-all" title={idStr}>{idStr}</span>
            <CopyBtn value={idStr} label="job id" />
          </span>
          <Badge variant={stateBadge(job.state) as never} className="font-mono text-xs tabular-nums">{job.state}</Badge>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface-blueprint px-2.5 py-1 font-mono text-xs tabular-nums text-ink-muted">
            <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-pill motion-reduce:animate-none ${isPolling ? 'bg-venom motion-safe:animate-pulse' : 'bg-line'}`} />
            <span className="min-w-[3ch] text-center">{isPolling ? 'Live' : 'Idle'}</span>
          </span>
          <span className="sr-only" aria-live="polite" aria-atomic="true">{isPolling ? `Polling every ${TRAINING_POLL_MS}ms` : 'Polling paused — terminal state'}</span>
        </div>

        {/* meta — blueprint grid with PricingRow density */}
        <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
          <BlueprintGridCell className="bg-surface-blueprint p-4">
            <div className="space-y-1">
              <h2 className="font-serif text-sm font-bold leading-none tracking-tight text-ink">Meta</h2>
              <p className="text-xs leading-4 text-ink-muted">Training 10-state — <code className="rounded-row bg-surface-sunken px-1 py-0.5 font-mono text-xs">queued → provisioning → initializing → running → checkpointing → finalizing → completed</code> plus <code className="rounded-row bg-surface-sunken px-1 py-0.5 font-mono text-xs">failed / cancelling → cancelled</code> · poll {TRAINING_POLL_MS}ms while active</p>
            </div>
          </BlueprintGridCell>
          <PricingRow title="baseModelId" description={baseModelIdStr} badge="ULID" />
          <BlueprintGridCell className="bg-surface-blueprint px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-muted">baseModelId</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-ink"><span>{baseModelIdStr}</span><CopyBtn value={String(job.baseModelId ?? '')} label="baseModelId" /></span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-surface-blueprint px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-muted">baseVersionId</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-ink"><span>{baseVersionIdStr}</span><CopyBtn value={String(job.baseVersionId ?? '')} label="baseVersionId" /></span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-surface-blueprint px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-muted">datasetId</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-ink"><span>{datasetIdStr}</span><CopyBtn value={String(job.datasetId ?? '')} label="datasetId" /></span>
            </div>
          </BlueprintGridCell>
          <PricingRow title="method" description={String(job.method)} badge={String(job.method)} />
          <BlueprintGridCell className="bg-surface-blueprint px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-muted">gpuType × count</span>
              <span className="font-mono text-xs tabular-nums text-ink">{job.gpuType} × {job.gpuCount}</span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-surface-blueprint px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-muted">sourceJobId</span>
              {sourceJobId ? (<span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-ink"><span>{sourceJobIdStr}</span><CopyBtn value={String(sourceJobId)} label="sourceJobId" /></span>) : (<span className="font-mono text-xs text-ink-muted">—</span>)}
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-surface-blueprint px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-muted">outputVersionId</span>
              {job.outputVersionId ? (
                <span className="inline-flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums break-all text-ink">
                  <span>{outputVersionIdStr}</span><CopyBtn value={outputVersionIdStr} label="outputVersionId" />
                  {job.state === 'completed' && (<Link to={`/models/${job.baseModelId}`} className="rounded-pill border border-line bg-surface px-2 py-0.5 text-xs font-medium tabular-nums text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom motion-reduce:transition-none">View model · lineage</Link>)}
                </span>
              ) : (<span className="font-mono text-xs text-ink-muted">— null until completed (fine_tune)</span>)}
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-surface-blueprint px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-muted">resumeCount</span>
              <span className="inline-flex items-center gap-2 font-mono text-xs tabular-nums text-ink"><span>{resumeCount ?? '—'}{resumeCount != null ? `  ${resumeCountNum}/${maxResume}` : ''}</span><Badge variant="outline" className="font-mono text-[12px] tabular-nums">{resumeCountNum}/{maxResume}</Badge></span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-surface-blueprint px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-ink-muted">created / updated</span>
              <span className="font-mono text-xs tabular-nums text-ink"><span title={String(job.createdAt)}>{formatDateTime(job.createdAt)}</span>{' / '}<span title={String(job.updatedAt)}>{formatDateTime(job.updatedAt)}</span></span>
            </div>
          </BlueprintGridCell>
          {job.error && (
            <BlueprintGridCell className="bg-surface-blueprint px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-ink-muted">error</span>
                <span className="max-w-[60ch] break-all font-mono text-xs text-destructive">{job.error}</span>
              </div>
            </BlueprintGridCell>
          )}
          {hyper && (
            <BlueprintGridCell className="bg-surface-blueprint p-4">
              <h3 className="mb-2 font-serif text-sm font-semibold text-ink">Hyperparameters</h3>
              <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
                {Object.entries(hyper).map(([k, v]) => (
                  <PricingRow key={k} title={k} description={String(v)} />
                ))}
              </BlueprintGrid>
            </BlueprintGridCell>
          )}
          <BlueprintGridCell className="bg-surface-blueprint p-4">
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void q.refetch()} className="inline-flex h-8 items-center rounded-pill border border-line bg-surface px-3 text-xs font-medium tabular-nums text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom motion-reduce:transition-none">Refresh</button>
              <button onClick={() => void navigator.clipboard.writeText(idStr)} className="inline-flex h-8 items-center rounded-pill border border-line bg-surface px-3 text-xs font-medium tabular-nums text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom motion-reduce:transition-none">Copy job ID</button>
              {job.state === 'failed' && (
                <span className="inline-flex items-center gap-2">
                  <Button size="sm" loading={resumeMut.isPending} disabled={!canResumeNow} title={resumeTitle} onClick={() => void resumeMut.mutateAsync()} className="rounded-pill focus-visible:ring-venom">Resume</Button>
                  <Badge variant="outline" className="font-mono text-[12px] tabular-nums">{resumeCountNum}/{maxResume}</Badge>
                </span>
              )}
            </div>
            {resumeMut.isError ? (<p className="mt-2 font-mono text-xs break-all text-destructive">{resumeMut.error instanceof Error ? resumeMut.error.message : 'Resume failed'}</p>) : null}
          </BlueprintGridCell>
        </BlueprintGrid>

        {/* stage — blueprint grid */}
        <BlueprintGrid cols={1} className="gap-px bg-border-blueprint">
          <BlueprintGridCell className="bg-surface-blueprint p-4">
            <div className="space-y-1">
              <h2 className="font-serif text-sm font-bold leading-none tracking-tight text-ink">Stage</h2>
              <p className="text-xs leading-4 text-ink-muted">Polls every {TRAINING_POLL_MS}ms while <code className="rounded-row bg-surface-sunken px-1 py-0.5 font-mono text-xs">{ACTIVE_STATES.join(' / ')}</code> — stops at <code className="rounded-row bg-surface-sunken px-1 py-0.5 font-mono text-xs">completed / failed / cancelled</code></p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-surface-blueprint p-4">
            <div className="space-y-3">
              <div className="text-xs font-medium tracking-wide text-ink-muted">Main flow</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {FLOW.map((s, idx) => {
                  const isCurrent = job.state === s
                  const isCompleted = s === 'completed'
                  return (
                    <span key={s} className="inline-flex items-center gap-1.5">
                      <Badge variant={stateBadge(s) as never} className={`font-mono text-xs tabular-nums ${isCurrent ? (isCompleted ? 'bg-sage text-white border-transparent' : 'bg-clay text-white border-transparent') : ''}`} aria-current={isCurrent ? 'step' : undefined}>{s}</Badge>
                      {idx < FLOW.length - 1 && <span className="text-xs text-ink-muted" aria-hidden="true">→</span>}
                    </span>
                  )
                })}
                <span className="mx-1 hidden h-px w-6 bg-line sm:inline-block" aria-hidden="true" />
                <Badge variant={stateBadge('failed') as never} className={`font-mono text-xs tabular-nums ${job.state === 'failed' ? 'bg-clay text-white border-transparent' : ''}`} aria-current={job.state === 'failed' ? 'step' : undefined}>failed</Badge>
                <span className="text-xs text-ink-muted">terminal</span>
                <span className="mx-1 hidden h-px w-6 bg-line sm:inline-block" aria-hidden="true" />
                <Badge variant={stateBadge('cancelling') as never} className={`font-mono text-xs tabular-nums ${job.state === 'cancelling' ? 'bg-clay text-white border-transparent' : ''}`} aria-current={job.state === 'cancelling' ? 'step' : undefined}>cancelling</Badge>
                <span className="text-xs text-ink-muted" aria-hidden="true">→</span>
                <Badge variant={stateBadge('cancelled') as never} className={`font-mono text-xs tabular-nums ${job.state === 'cancelled' ? 'bg-clay text-white border-transparent' : ''}`} aria-current={job.state === 'cancelled' ? 'step' : undefined}>cancelled</Badge>
                <span className="text-xs text-ink-muted">terminal</span>
              </div>
              <p className="text-xs leading-5 text-ink-muted">Training progresses queued → provisioning → initializing → running → checkpointing → finalizing → completed. Failed can exit from any active state; cancelling → cancelled.</p>
              <p className="text-xs text-ink-muted">Current status: <span className="font-semibold text-clay">{job.state}</span></p>
              <div className="rounded-row border border-dashed border-line-strong bg-surface-sunken p-3 text-xs leading-relaxed text-ink-muted">Status updates automatically. {job.state === 'failed' ? 'You can resume a failed job.' : job.state === 'completed' ? 'Training completed successfully.' : 'Training in progress.'}</div>
            </div>
          </BlueprintGridCell>
        </BlueprintGrid>

        <div className="px-0 py-2">
          <JsonViewer data={detailsPayload} title="Raw" defaultCollapsed variant="reference" collapsedLabel="Full job payload — progress/status JSON-lines from NodeAgent when present" />
        </div>
      </div>
    </BlueprintShell>
  )
}
