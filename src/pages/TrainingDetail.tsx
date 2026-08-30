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
      className="inline-flex h-6 shrink-0 items-center rounded-full border border-[#222225] bg-[#111113] px-1.5 text-[12px] font-medium leading-none text-[#A1A1AA] hover:bg-[#0a0a0a] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none"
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
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 border-b border-[#222225] bg-[#111113] px-4 py-3 text-xs text-[#A1A1AA]">
            <Link to="/training" className="rounded-full px-1 py-0.5 hover:bg-[#0a0a0a] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">训练<span aria-hidden="true"> · </span>Training</Link>
            <span aria-hidden="true" className="text-[#A1A1AA]"><ChevronRight className="h-3 w-3" aria-hidden="true" /></span>
            <span aria-current="page" className="max-w-[28ch] truncate font-medium text-[#FAFAFA]" title={id}>{id ?? '—'}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-3 border-b border-[#222225] bg-[#111113] px-4 py-4">
            <Link to="/training" aria-label="返回训练列表" className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-full border border-[#222225] bg-[#111113] px-3 text-sm font-medium tabular-nums text-[#A1A1AA] hover:bg-[#0a0a0a] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none shrink-0"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />返回训练</Link>
            <h1 className="font-mono text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-[#FAFAFA] text-balance">Training job</h1>
          </div>
          <div className="border border-dashed border-[#222225] bg-[#000] p-8 text-center">
            <p className="font-mono text-sm font-medium text-[#FAFAFA]">No organization selected</p>
            <p className="mt-1 font-mono text-xs leading-5 text-[#A1A1AA]">Select an org to view this training job — every request is scoped by <code className="rounded-none bg-[#0a0a0a] px-1 py-0.5 font-mono text-xs">?orgId=</code></p>
            <a href="/" className="mt-4 inline-flex min-h-9 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">Select org</a>
          </div>
        </div>
      </BlueprintShell>
    )
  if (q.isLoading)
    return (
      <BlueprintShell>
        <div className="border-b border-[#222225] bg-[#111113] px-4 py-4">
          <div className="flex items-center gap-2 font-mono text-xs text-[#A1A1AA]"><span className="h-3 w-3 animate-pulse rounded-full bg-[#222225] motion-reduce:animate-none" />Loading job…</div>
        </div>
        <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
          {[0, 1, 2].map((i) => (
            <BlueprintGridCell key={i} className="bg-[#111113] p-4"><div className="h-6 animate-pulse rounded-full bg-[#222225] motion-reduce:animate-none" /></BlueprintGridCell>
          ))}
        </BlueprintGrid>
      </BlueprintShell>
    )
  if (q.isError) {
    const msg = q.error instanceof Error ? q.error.message : 'Failed'
    return (
      <BlueprintShell>
        <div className="border border-dashed border-[#222225] bg-[#000] p-6 text-center">
          <p className="font-mono text-sm font-medium text-[#FAFAFA]">Failed to load training job</p>
          <p className="mt-1 font-mono text-xs break-all leading-5 text-[#A1A1AA]">{msg}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => q.refetch()} className="inline-flex min-h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-4 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">Retry</button>
            <Link to="/training" className="inline-flex min-h-8 items-center rounded-full bg-[#FAFAFA] px-4 text-xs font-medium tabular-nums text-[#000] hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">Back to Training</Link>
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
        <div className="border border-dashed border-[#222225] bg-[#000] p-6 text-center">
          <p className="font-mono text-sm font-medium text-[#FAFAFA]">Training job not found</p>
          <p className="mt-1 font-mono text-xs text-[#A1A1AA]">The job id could not be resolved — check the URL or return to the queue.</p>
          <Link to="/training" className="mt-3 inline-flex min-h-8 items-center rounded-full bg-[#FAFAFA] px-4 text-xs font-medium tabular-nums text-[#000] hover:bg-[#FAFAFA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">Back to Training</Link>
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
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 border-b border-[#222225] bg-[#111113] px-4 py-3 text-xs text-[#A1A1AA]">
          <Link to="/training" className="rounded-full px-1 py-0.5 hover:bg-[#0a0a0a] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">训练<span aria-hidden="true"> · </span>Training</Link>
          <span aria-hidden="true" className="text-[#A1A1AA]"><ChevronRight className="h-3 w-3" aria-hidden="true" /></span>
          <span aria-current="page" className="max-w-[28ch] truncate font-mono text-[#FAFAFA]" title={idStr}>{idStr.slice(0, 8)}…</span>
        </nav>

        <div className="flex flex-wrap items-center gap-3 border-b border-[#222225] bg-[#111113] px-4 py-4">
          <Link to="/training" aria-label="返回训练列表" className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-full border border-[#222225] bg-[#111113] px-3 text-sm font-medium tabular-nums text-[#A1A1AA] hover:bg-[#0a0a0a] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none shrink-0"><ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />返回训练</Link>
          <h1 className="font-mono text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-[#FAFAFA] text-balance">Training job</h1>
          <span className="inline-flex items-center gap-1.5">
            <span className="font-mono text-xs tabular-nums text-[#A1A1AA] break-all" title={idStr}>{idStr}</span>
            <CopyBtn value={idStr} label="job id" />
          </span>
          <Badge variant={stateBadge(job.state) as never} className="font-mono text-xs tabular-nums">{job.state}</Badge>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs tabular-nums text-[#A1A1AA]">
            <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-[#6366F1] motion-safe:animate-pulse' : 'bg-[#222225]'}`} />
            <span className="min-w-[3ch] text-center">{isPolling ? 'Live' : 'Idle'}</span>
          </span>
          <span className="sr-only" aria-live="polite" aria-atomic="true">{isPolling ? `Polling every ${TRAINING_POLL_MS}ms` : 'Polling paused — terminal state'}</span>
        </div>

        {/* meta — blueprint grid with PricingRow density */}
        <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="space-y-1">
              <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-[#FAFAFA]">Meta</h2>
              <p className="text-xs leading-4 text-[#A1A1AA]">Training 10-state — <code className="rounded-none bg-[#0a0a0a] px-1 py-0.5 font-mono text-xs">queued → provisioning → initializing → running → checkpointing → finalizing → completed</code> plus <code className="rounded-none bg-[#0a0a0a] px-1 py-0.5 font-mono text-xs">failed / cancelling → cancelled</code> · poll {TRAINING_POLL_MS}ms while active</p>
            </div>
          </BlueprintGridCell>
          <PricingRow title="baseModelId" description={baseModelIdStr} badge="ULID" />
          <BlueprintGridCell className="bg-[#111113] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#A1A1AA]">baseModelId</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-[#FAFAFA]"><span>{baseModelIdStr}</span><CopyBtn value={String(job.baseModelId ?? '')} label="baseModelId" /></span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-[#111113] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#A1A1AA]">baseVersionId</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-[#FAFAFA]"><span>{baseVersionIdStr}</span><CopyBtn value={String(job.baseVersionId ?? '')} label="baseVersionId" /></span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-[#111113] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#A1A1AA]">datasetId</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-[#FAFAFA]"><span>{datasetIdStr}</span><CopyBtn value={String(job.datasetId ?? '')} label="datasetId" /></span>
            </div>
          </BlueprintGridCell>
          <PricingRow title="method" description={String(job.method)} badge={String(job.method)} />
          <BlueprintGridCell className="bg-[#111113] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#A1A1AA]">gpuType × count</span>
              <span className="font-mono text-xs tabular-nums text-[#FAFAFA]">{job.gpuType} × {job.gpuCount}</span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-[#111113] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#A1A1AA]">sourceJobId</span>
              {sourceJobId ? (<span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums break-all text-[#FAFAFA]"><span>{sourceJobIdStr}</span><CopyBtn value={String(sourceJobId)} label="sourceJobId" /></span>) : (<span className="font-mono text-xs text-[#A1A1AA]">—</span>)}
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-[#111113] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#A1A1AA]">outputVersionId</span>
              {job.outputVersionId ? (
                <span className="inline-flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums break-all text-[#FAFAFA]">
                  <span>{outputVersionIdStr}</span><CopyBtn value={outputVersionIdStr} label="outputVersionId" />
                  {job.state === 'completed' && (<Link to={`/models/${job.baseModelId}`} className="rounded-full border border-[#222225] bg-[#111113] px-2 py-0.5 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">View model · lineage</Link>)}
                </span>
              ) : (<span className="font-mono text-xs text-[#A1A1AA]">— null until completed (fine_tune)</span>)}
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-[#111113] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#A1A1AA]">resumeCount</span>
              <span className="inline-flex items-center gap-2 font-mono text-xs tabular-nums text-[#FAFAFA]"><span>{resumeCount ?? '—'}{resumeCount != null ? `  ${resumeCountNum}/${maxResume}` : ''}</span><Badge variant="outline" className="font-mono text-[12px] tabular-nums">{resumeCountNum}/{maxResume}</Badge></span>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-[#111113] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#A1A1AA]">created / updated</span>
              <span className="font-mono text-xs tabular-nums text-[#FAFAFA]"><span title={String(job.createdAt)}>{formatDateTime(job.createdAt)}</span>{' / '}<span title={String(job.updatedAt)}>{formatDateTime(job.updatedAt)}</span></span>
            </div>
          </BlueprintGridCell>
          {job.error && (
            <BlueprintGridCell className="bg-[#111113] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-[#A1A1AA]">error</span>
                <span className="max-w-[60ch] break-all font-mono text-xs text-[#ef4444]">{job.error}</span>
              </div>
            </BlueprintGridCell>
          )}
          {hyper && (
            <BlueprintGridCell className="bg-[#111113] p-4">
              <h3 className="mb-2 font-mono text-sm font-semibold text-[#FAFAFA]">Hyperparameters</h3>
              <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
                {Object.entries(hyper).map(([k, v]) => (
                  <PricingRow key={k} title={k} description={String(v)} />
                ))}
              </BlueprintGrid>
            </BlueprintGridCell>
          )}
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void q.refetch()} className="inline-flex h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-3 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">Refresh</button>
              <button onClick={() => void navigator.clipboard.writeText(idStr)} className="inline-flex h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-3 text-xs font-medium tabular-nums text-[#FAFAFA] hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] motion-reduce:transition-none">Copy job ID</button>
              {job.state === 'failed' && (
                <span className="inline-flex items-center gap-2">
                  <Button size="sm" loading={resumeMut.isPending} disabled={!canResumeNow} title={resumeTitle} onClick={() => void resumeMut.mutateAsync()} className="rounded-full focus-visible:ring-[#6366F1]">Resume</Button>
                  <Badge variant="outline" className="font-mono text-[12px] tabular-nums">{resumeCountNum}/{maxResume}</Badge>
                </span>
              )}
            </div>
            {resumeMut.isError ? (<p className="mt-2 font-mono text-xs break-all text-[#ef4444]">{resumeMut.error instanceof Error ? resumeMut.error.message : 'Resume failed'}</p>) : null}
          </BlueprintGridCell>
        </BlueprintGrid>

        {/* stage — blueprint grid */}
        <BlueprintGrid cols={1} className="gap-px bg-[#222225]">
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="space-y-1">
              <h2 className="font-mono text-sm font-bold leading-none tracking-tight text-[#FAFAFA]">Stage</h2>
              <p className="text-xs leading-4 text-[#A1A1AA]">Polls every {TRAINING_POLL_MS}ms while <code className="rounded-none bg-[#0a0a0a] px-1 py-0.5 font-mono text-xs">{ACTIVE_STATES.join(' / ')}</code> — stops at <code className="rounded-none bg-[#0a0a0a] px-1 py-0.5 font-mono text-xs">completed / failed / cancelled</code></p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-[#111113] p-4">
            <div className="space-y-3">
              <div className="text-xs font-medium tracking-wide text-[#A1A1AA]">Main flow</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {FLOW.map((s, idx) => {
                  const isCurrent = job.state === s
                  const isCompleted = s === 'completed'
                  return (
                    <span key={s} className="inline-flex items-center gap-1.5">
                      <Badge variant={stateBadge(s) as never} className={`font-mono text-xs tabular-nums ${isCurrent ? (isCompleted ? 'bg-[#6366F1] text-[#FAFAFA] border-transparent' : 'bg-[#6366F1] text-[#FAFAFA] border-transparent') : ''}`} aria-current={isCurrent ? 'step' : undefined}>{s}</Badge>
                      {idx < FLOW.length - 1 && <span className="text-xs text-[#A1A1AA]" aria-hidden="true">→</span>}
                    </span>
                  )
                })}
                <span className="mx-1 hidden h-px w-6 bg-[#222225] sm:inline-block" aria-hidden="true" />
                <Badge variant={stateBadge('failed') as never} className={`font-mono text-xs tabular-nums ${job.state === 'failed' ? 'bg-[#6366F1] text-[#FAFAFA] border-transparent' : ''}`} aria-current={job.state === 'failed' ? 'step' : undefined}>failed</Badge>
                <span className="text-xs text-[#A1A1AA]">terminal</span>
                <span className="mx-1 hidden h-px w-6 bg-[#222225] sm:inline-block" aria-hidden="true" />
                <Badge variant={stateBadge('cancelling') as never} className={`font-mono text-xs tabular-nums ${job.state === 'cancelling' ? 'bg-[#6366F1] text-[#FAFAFA] border-transparent' : ''}`} aria-current={job.state === 'cancelling' ? 'step' : undefined}>cancelling</Badge>
                <span className="text-xs text-[#A1A1AA]" aria-hidden="true">→</span>
                <Badge variant={stateBadge('cancelled') as never} className={`font-mono text-xs tabular-nums ${job.state === 'cancelled' ? 'bg-[#6366F1] text-[#FAFAFA] border-transparent' : ''}`} aria-current={job.state === 'cancelled' ? 'step' : undefined}>cancelled</Badge>
                <span className="text-xs text-[#A1A1AA]">terminal</span>
              </div>
              <p className="text-xs leading-5 text-[#A1A1AA]">Training progresses queued → provisioning → initializing → running → checkpointing → finalizing → completed. Failed can exit from any active state; cancelling → cancelled.</p>
              <p className="text-xs text-[#A1A1AA]">Current status: <span className="font-semibold text-[#6366F1]">{job.state}</span></p>
              <div className="rounded-none border border-dashed border-[#222225] bg-[#000] p-3 text-xs leading-relaxed text-[#A1A1AA]">Status updates automatically. {job.state === 'failed' ? 'You can resume a failed job.' : job.state === 'completed' ? 'Training completed successfully.' : 'Training in progress.'}</div>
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
