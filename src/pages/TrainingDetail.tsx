import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { formatDateTime } from '@/lib/unwrap'
import { ChevronLeft, ChevronRight } from '@/components/ui/icon'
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
      className="inline-flex h-6 shrink-0 items-center rounded-xl border border-line bg-surface px-1.5 text-[10px] font-medium leading-none text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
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
      <div className="space-y-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
          <Link to="/training" className="rounded-lg px-1 py-0.5 hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay">
            训练<span aria-hidden="true"> · </span>Training
          </Link>
          <span aria-hidden="true" className="text-ink-muted">
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </span>
          <span aria-current="page" className="max-w-[28ch] truncate font-medium text-ink" title={id}>
            {id ?? '—'}
          </span>
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/training"
            aria-label="返回训练列表"
            className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay shrink-0"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            返回训练
          </Link>
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-ink text-balance">
            Training job
          </h1>
        </div>
        <Card variant="reference">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-ink">No organization selected</p>
            <p className="mt-1 font-mono text-xs text-ink-muted">
              Select an org to view this training job — every request is scoped by{' '}
              <code className="rounded-xl border border-line bg-surface px-1 py-0.5">?orgId=</code>
            </p>
          </CardContent>
        </Card>
      </div>
    )
  if (q.isLoading) return <div className="text-sm text-ink-muted">Loading…</div>
  if (q.isError) {
    const msg = q.error instanceof Error ? q.error.message : 'Failed'
    return <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{msg}</div>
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

  if (!job) return <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">Training job not found</div>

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
  const resumePending = resumeMut.isPending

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

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
        <Link to="/training" className="rounded-lg px-1 py-0.5 hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay">
          训练<span aria-hidden="true"> · </span>Training
        </Link>
        <span aria-hidden="true" className="text-ink-muted">
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
        </span>
        <span aria-current="page" className="max-w-[28ch] truncate font-mono text-ink" title={idStr}>
          {idStr.slice(0, 8)}…
        </span>
      </nav>

      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/training"
          aria-label="返回训练列表"
          className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay shrink-0"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          返回训练
        </Link>
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-ink text-balance">
          Training job
        </h1>
        <span className="inline-flex items-center gap-1.5">
          <span className="font-mono text-xs text-ink-muted break-all" title={idStr}>
            {idStr}
          </span>
          <CopyBtn value={idStr} label="job id" />
        </span>
        <Badge variant={stateBadge(job.state) as never}>{job.state}</Badge>
      </div>

      <Card variant="result">
        <CardHeader>
          <CardTitle>Meta</CardTitle>
          <CardDescription>
            Training 10-state — <code className="font-mono text-xs">queued <span aria-hidden="true">→</span> provisioning <span aria-hidden="true">→</span> initializing <span aria-hidden="true">→</span> running <span aria-hidden="true">→</span> checkpointing <span aria-hidden="true">→</span> finalizing <span aria-hidden="true">→</span> completed</code> plus{' '}
            <code className="font-mono text-xs">failed / cancelling <span aria-hidden="true">→</span> cancelled</code> <span aria-hidden="true">·</span> poll {TRAINING_POLL_MS}ms while active
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Training job meta</caption>
              <thead className="bg-surface-sunken text-xs text-ink-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Field</th>
                  <th scope="col" className="px-3 py-2 font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">baseModelId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    <span className="inline-flex items-center gap-1.5">
                      <span>{baseModelIdStr}</span>
                      <CopyBtn value={String(job.baseModelId ?? '')} label="baseModelId" />
                    </span>
                  </td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">baseVersionId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    <span className="inline-flex items-center gap-1.5">
                      <span>{baseVersionIdStr}</span>
                      <CopyBtn value={String(job.baseVersionId ?? '')} label="baseVersionId" />
                    </span>
                  </td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">datasetId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    <span className="inline-flex items-center gap-1.5">
                      <span>{datasetIdStr}</span>
                      <CopyBtn value={String(job.datasetId ?? '')} label="datasetId" />
                    </span>
                  </td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">method</th>
                  <td className="px-3 py-2 font-mono text-xs">{job.method}</td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">gpuType × count</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    {job.gpuType} × {job.gpuCount}
                  </td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">sourceJobId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    {sourceJobId ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span>{sourceJobIdStr}</span>
                        <CopyBtn value={String(sourceJobId)} label="sourceJobId" />
                      </span>
                    ) : (
                      <span className="text-ink-muted">—</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">outputVersionId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    {job.outputVersionId ? (
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <span>{outputVersionIdStr}</span>
                        <CopyBtn value={outputVersionIdStr} label="outputVersionId" />
                        {job.state === 'completed' && (
                          <Link
                            to={`/models/${job.baseModelId}`}
                            className="underline decoration-line underline-offset-4 hover:text-ink"
                          >
                            View model <span aria-hidden="true">·</span> lineage
                          </Link>
                        )}
                      </span>
                    ) : (
                      <span className="text-ink-muted">— null until completed (fine_tune)</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">resumeCount</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    <span className="inline-flex items-center gap-2">
                      <span>
                        {resumeCount ?? '—'}
                        {resumeCount != null ? `  ${resumeCountNum}/${maxResume}` : ''}
                      </span>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {resumeCountNum}/{maxResume}
                      </Badge>
                    </span>
                  </td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">created / updated</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    <span title={String(job.createdAt)}>{formatDateTime(job.createdAt)}</span>
                    {' / '}
                    <span title={String(job.updatedAt)}>{formatDateTime(job.updatedAt)}</span>
                  </td>
                </tr>
                {job.error && (
                  <tr className="border-b border-line last:border-0">
                    <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">error</th>
                    <td className="px-3 py-2 text-xs text-destructive break-all">{job.error}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {hyper && (
            <div className="mt-6">
              <h3 className="mb-2 font-serif text-sm font-semibold text-ink">Hyperparameters</h3>
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Hyperparameters</caption>
                  <thead className="bg-surface-sunken text-xs text-ink-muted">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">Key</th>
                      <th scope="col" className="px-3 py-2 font-medium">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(hyper).map(([k, v]) => (
                      <tr key={k} className="border-b border-line last:border-0">
                        <th scope="row" className="px-3 py-2 font-mono text-xs text-ink-muted text-left font-normal">{k}</th>
                        <td className="px-3 py-2 font-mono text-xs break-all">{String(v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => void q.refetch()}
              className="inline-flex h-8 items-center rounded-xl border border-line bg-surface px-3 text-xs font-medium hover:bg-surface-sunken"
            >
              Refresh
            </button>
            <button
              onClick={() => void navigator.clipboard.writeText(idStr)}
              className="inline-flex h-8 items-center rounded-xl border border-line bg-surface px-3 text-xs font-medium hover:bg-surface-sunken"
            >
              Copy job ID
            </button>
            {job.state === 'failed' && (
              <span className="inline-flex items-center gap-2">
                <Button
                  size="sm"
                  loading={resumeMut.isPending}
                  disabled={!canResumeNow}
                  title={resumeTitle}
                  onClick={() => void resumeMut.mutateAsync()}
                >
                  Resume
                </Button>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {resumeCountNum}/{maxResume}
                </Badge>
              </span>
            )}
          </div>
          {resumeMut.isError ? (
            <p className="mt-2 text-xs text-destructive break-all">
              {resumeMut.error instanceof Error ? resumeMut.error.message : 'Resume failed'}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card variant="result">
        <CardHeader>
          <CardTitle>Stage</CardTitle>
          <CardDescription>
            Polls every {TRAINING_POLL_MS}ms while{' '}
            <code className="font-mono text-xs">{ACTIVE_STATES.join(' / ')}</code> — stops at{' '}
            <code className="font-mono text-xs">completed / failed / cancelled</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="mb-2 text-xs font-medium tracking-wide text-ink-muted">Main flow</div>
            <div className="flex flex-wrap items-center gap-1.5">
              {FLOW.map((s, idx) => {
                const isCurrent = job.state === s
                const isCompleted = s === 'completed'
                return (
                  <span key={s} className="inline-flex items-center gap-1.5">
                    <Badge
                      variant={stateBadge(s) as never}
                      className={
                        isCurrent
                          ? isCompleted
                            ? 'bg-sage text-white border-transparent shadow-clay-glow'
                            : 'bg-clay text-white border-transparent shadow-clay-glow'
                          : ''
                      }
                      aria-current={isCurrent ? 'step' : undefined}
                    >
                      {s}
                    </Badge>
                    {idx < FLOW.length - 1 && <span className="text-xs text-ink-muted" aria-hidden="true">→</span>}
                  </span>
                )
              })}
              <span className="mx-1 hidden h-px w-6 bg-line sm:inline-block" aria-hidden="true" />
              <Badge
                variant={stateBadge('failed') as never}
                className={job.state === 'failed' ? 'bg-clay text-white border-transparent' : ''}
                aria-current={job.state === 'failed' ? 'step' : undefined}
              >
                failed
              </Badge>
              <span className="text-xs text-ink-muted">terminal</span>
              <span className="mx-1 hidden h-px w-6 bg-line sm:inline-block" aria-hidden="true" />
              <Badge
                variant={stateBadge('cancelling') as never}
                className={job.state === 'cancelling' ? 'bg-clay text-white border-transparent shadow-clay-glow' : ''}
                aria-current={job.state === 'cancelling' ? 'step' : undefined}
              >
                cancelling
              </Badge>
              <span className="text-xs text-ink-muted" aria-hidden="true">→</span>
              <Badge
                variant={stateBadge('cancelled') as never}
                className={job.state === 'cancelled' ? 'bg-clay text-white border-transparent' : ''}
                aria-current={job.state === 'cancelled' ? 'step' : undefined}
              >
                cancelled
              </Badge>
              <span className="text-xs text-ink-muted">terminal</span>
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              Training progresses queued <span aria-hidden="true">→</span> provisioning <span aria-hidden="true">→</span> initializing <span aria-hidden="true">→</span> running <span aria-hidden="true">→</span> checkpointing <span aria-hidden="true">→</span> finalizing <span aria-hidden="true">→</span> completed. Failed can exit from any
              active state; cancelling <span aria-hidden="true">→</span> cancelled.
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Current status: <span className="font-semibold text-clay">{job.state}</span>
            </p>
            <p className="mt-1 text-xs text-ink-muted">Badges show progression; failed is terminal from any active state</p>
          </div>

          <div className="rounded-xl border border-dashed border-line-strong bg-surface-sunken p-3 text-xs leading-relaxed text-ink-muted">
            Status updates automatically.{' '}
            {job.state === 'failed' ? 'You can resume a failed job.' : job.state === 'completed' ? 'Training completed successfully.' : 'Training in progress.'}
          </div>
        </CardContent>
      </Card>

      <JsonViewer data={detailsPayload} title="Raw" defaultCollapsed variant="reference" collapsedLabel="Full job payload — progress/status JSON-lines from NodeAgent when present" />
    </div>
  )
}
