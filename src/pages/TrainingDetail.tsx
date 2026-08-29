import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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

function formatUtc(v: unknown): string {
  if (v == null || v === '') return '—'
  try {
    const d = new Date(String(v))
    if (Number.isNaN(d.getTime())) return String(v)
    return d.toLocaleString('en-US', { timeZone: 'UTC', hour12: false }) + ' UTC'
  } catch {
    return String(v ?? '—')
  }
}

function CopyBtn({ value, label }: { value: string; label?: string }) {
  if (!value || value === '—') return null
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard.writeText(String(value))}
      className="inline-flex h-6 shrink-0 items-center rounded-md border border-[oklch(0.92_0.01_75)] bg-white px-1.5 text-[10px] font-medium leading-none text-[oklch(0.50_0.02_55)] hover:bg-[oklch(0.98_0.012_75)] hover:text-[oklch(0.21_0.015_55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]"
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

  const q = useQuery({
    queryKey: ['training-job', id, activeOrgId],
    queryFn: () =>
      apiFetch<{ job: TrainingJob; progress?: unknown; status?: unknown }>(`/training/jobs/${id}`, {
        orgId: activeOrgId ?? undefined,
      }),
    enabled: !!activeOrgId,
    refetchInterval: (qq) => {
      const data = qq.state.data as { job: TrainingJob } | undefined
      const s = data?.job.state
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
    },
  })

  if (!activeOrgId)
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/training"
            className="text-sm text-[oklch(0.50_0.02_55)] underline decoration-[oklch(0.92_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]"
          >
            ← Training
          </Link>
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
            Training job
          </h1>
        </div>
        <Card className="border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-[oklch(0.21_0.015_55)]">No organization selected</p>
            <p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">
              Select an org to view this training job — every request is scoped by{' '}
              <code className="rounded border border-[oklch(0.92_0.01_75)] bg-white px-1 py-0.5">?orgId=</code>
            </p>
          </CardContent>
        </Card>
      </div>
    )
  if (q.isLoading) return <div className="text-sm text-zinc-500">Loading…</div>
  if (q.isError) {
    const msg = q.error instanceof Error ? q.error.message : 'Failed'
    return <div className="rounded bg-red-50 p-3 text-sm text-red-700">{msg}</div>
  }

  const data = q.data as { job: TrainingJob; progress?: unknown; status?: unknown } | undefined
  const job = data?.job as TrainingJob & {
    sourceJobId?: string | null
    resumeCount?: number
    spec?: Record<string, unknown> & { sourceJobId?: string; resumeCount?: number; maxResumeCount?: number; hyperparameters?: Record<string, unknown> }
    hyperparameters?: Record<string, unknown>
  } & Record<string, unknown>

  if (!job) return <div className="rounded bg-red-50 p-3 text-sm text-red-700">Training job not found</div>

  // derive lineage fields that may live on job or job.spec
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
  const rawProgress = data?.progress
  const rawStatus = data?.status
  // details = spec + hyperparameters + progress/status for raw view
  const detailsPayload = {
    job,
    ...(rawProgress !== undefined ? { progress: rawProgress } : {}),
    ...(rawStatus !== undefined ? { status: rawStatus } : {}),
  }

  // resume guard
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

  // hyperparameters derive
  let hyper: Record<string, unknown> | null = null
  const h1 = (job.spec as Record<string, unknown> | undefined)?.hyperparameters as Record<string, unknown> | undefined
  const h2 = (job as unknown as Record<string, unknown>).hyperparameters as Record<string, unknown> | undefined
  if (h1 && typeof h1 === 'object' && !Array.isArray(h1) && Object.keys(h1).length > 0) {
    hyper = h1
  } else if (h2 && typeof h2 === 'object' && !Array.isArray(h2) && Object.keys(h2).length > 0) {
    hyper = h2
  } else {
    // fallback: spec itself may hold hyperparameters flat
    // only treat spec as hyperparameters if it contains no known job top-level keys beyond hyper-like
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
      // if spec has hyperparameters keys mixed in, use filtered; if spec is purely hyperparameters (no known keys), use whole spec
      if (entries.length > 0) {
        if (filtered.length === entries.length && entries.length > 0) {
          // spec is flat hyperparameters (e.g. { learning_rate, epochs })
          // heuristic: if spec looks like hyper map (small keys, no ULID values), treat as hyper
          // but to avoid false positive when spec is empty, require at least one hyper-like key
          const hyperLikeKeys = ['learning_rate', 'lr', 'epochs', 'batch_size', 'batchSize', 'weight_decay', 'warmup', 'lora_r', 'lora_alpha', 'dropout', 'max_steps', 'gradient_accumulation']
          const hasHyperLike = entries.some(([k]) => hyperLikeKeys.includes(k) || k.includes('rate') || k.includes('epoch') || k.includes('batch'))
          if (hasHyperLike || entries.length <= 6) {
            // if no known keys and small, assume it is hyperparameters only when h1/h2 missing but spec has content
            // However to avoid showing job spec as hyper when it clearly is job spec (contains baseModelId etc), we already filtered
            // So pure hyper case -> use spec
            hyper = specRec
          }
        } else if (filtered.length > 0) {
          hyper = Object.fromEntries(filtered) as Record<string, unknown>
          // if filtered is too generic (still contains job-like), keep only if has hyper-like
          if (Object.keys(hyper).length === 0) hyper = null
        }
      }
      // final fallback strict: if we used specRec directly but it still contains known keys, null out
      if (hyper === specRec) {
        const hasKnown = Object.keys(specRec).some((k) => !!knownNotHyper[k])
        if (hasKnown) {
          // spec contains known keys, so filtered should have been used; if we are here it means spec was pure but had known? shouldn't happen
          // fallback to filtered
          const f = Object.fromEntries(Object.entries(specRec).filter(([k]) => !knownNotHyper[k]))
          hyper = Object.keys(f).length > 0 ? f : null
        }
      }
    }
  }
  // if hyper still empty or not object, null
  if (hyper && (typeof hyper !== 'object' || Array.isArray(hyper) || Object.keys(hyper).length === 0)) hyper = null
  // also exclude case where hyper is same as spec and spec had no hyper-like content -> already handled

  const idStr = String(job.id)
  const baseModelIdStr = String(job.baseModelId ?? '—')
  const baseVersionIdStr = String(job.baseVersionId ?? '—')
  const datasetIdStr = String(job.datasetId ?? '—')
  const sourceJobIdStr = sourceJobId ? String(sourceJobId) : '—'
  const outputVersionIdStr = job.outputVersionId ? String(job.outputVersionId) : ''

  return (
    <div className="space-y-6">
      {/* Header — back Link + Display job id mono + stateBadge */}
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/training"
          className="text-sm text-[oklch(0.50_0.02_55)] underline decoration-[oklch(0.92_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]"
        >
          ← Training
        </Link>
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
          Training job
        </h1>
        <span className="inline-flex items-center gap-1.5">
          <span className="font-mono text-xs text-[oklch(0.50_0.02_55)] break-all" title={idStr}>
            {idStr}
          </span>
          <CopyBtn value={idStr} label="job id" />
        </span>
        <Badge variant={stateBadge(job.state) as never}>{job.state}</Badge>
      </div>

      {/* Meta */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Meta</CardTitle>
          <CardDescription>
            Training 10-state — <code className="font-mono text-xs">queued <span aria-hidden="true">→</span> provisioning <span aria-hidden="true">→</span> initializing <span aria-hidden="true">→</span> running <span aria-hidden="true">→</span> checkpointing <span aria-hidden="true">→</span> finalizing <span aria-hidden="true">→</span> completed</code> plus{' '}
            <code className="font-mono text-xs">failed / cancelling <span aria-hidden="true">→</span> cancelled</code> <span aria-hidden="true">·</span> poll {TRAINING_POLL_MS}ms while active
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-[oklch(0.92_0.01_75)]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[oklch(0.98_0.012_75)] text-xs text-[oklch(0.50_0.02_55)]">
                <tr>
                  <th className="px-3 py-2 font-medium">Field</th>
                  <th className="px-3 py-2 font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">baseModelId</td>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    <span className="inline-flex items-center gap-1.5">
                      <span>{baseModelIdStr}</span>
                      <CopyBtn value={String(job.baseModelId ?? '')} label="baseModelId" />
                    </span>
                  </td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">baseVersionId</td>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    <span className="inline-flex items-center gap-1.5">
                      <span>{baseVersionIdStr}</span>
                      <CopyBtn value={String(job.baseVersionId ?? '')} label="baseVersionId" />
                    </span>
                  </td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">datasetId</td>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    <span className="inline-flex items-center gap-1.5">
                      <span>{datasetIdStr}</span>
                      <CopyBtn value={String(job.datasetId ?? '')} label="datasetId" />
                    </span>
                  </td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">method</td>
                  <td className="px-3 py-2 font-mono text-xs">{job.method}</td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">gpuType × count</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {job.gpuType} × {job.gpuCount}
                  </td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">sourceJobId</td>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    {sourceJobId ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span>{sourceJobIdStr}</span>
                        <CopyBtn value={String(sourceJobId)} label="sourceJobId" />
                      </span>
                    ) : (
                      <span className="text-[oklch(0.50_0.02_55)]">—</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">outputVersionId</td>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    {job.outputVersionId ? (
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <span>{outputVersionIdStr}</span>
                        <CopyBtn value={outputVersionIdStr} label="outputVersionId" />
                        {job.state === 'completed' && (
                          <Link
                            to={`/models/${job.baseModelId}`}
                            className="underline decoration-[oklch(0.92_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]"
                          >
                            View model <span aria-hidden="true">·</span> lineage
                          </Link>
                        )}
                      </span>
                    ) : (
                      <span className="text-[oklch(0.50_0.02_55)]">— null until completed (fine_tune)</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">resumeCount</td>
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
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">created / updated</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    <span title={String(job.createdAt)}>{formatUtc(job.createdAt)}</span>
                    {' / '}
                    <span title={String(job.updatedAt)}>{formatUtc(job.updatedAt)}</span>
                  </td>
                </tr>
                {job.error && (
                  <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                    <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">error</td>
                    <td className="px-3 py-2 text-xs text-red-600 break-all">{job.error}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {hyper && (
            <div className="mt-6">
              <h3 className="mb-2 font-serif text-sm font-semibold text-[oklch(0.21_0.015_55)]">Hyperparameters</h3>
              <div className="overflow-x-auto rounded-xl border border-[oklch(0.92_0.01_75)]">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[oklch(0.98_0.012_75)] text-xs text-[oklch(0.50_0.02_55)]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Key</th>
                      <th className="px-3 py-2 font-medium">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(hyper).map(([k, v]) => (
                      <tr key={k} className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                        <td className="px-3 py-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">{k}</td>
                        <td className="px-3 py-2 font-mono text-xs break-all">{typeof v === 'string' ? v : JSON.stringify(v)}</td>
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
              className="inline-flex h-8 items-center rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 text-xs font-medium hover:bg-[oklch(0.98_0.012_75)]"
            >
              Refresh
            </button>
            <button
              onClick={() => void navigator.clipboard.writeText(idStr)}
              className="inline-flex h-8 items-center rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 text-xs font-medium hover:bg-[oklch(0.98_0.012_75)]"
            >
              Copy job ID
            </button>
            {job.state === 'failed' && (
              <span className="inline-flex items-center gap-2">
                <Button
                  size="sm"
                  disabled={!canResumeNow || resumePending}
                  title={resumeTitle}
                  onClick={() => void resumeMut.mutateAsync()}
                >
                  {resumePending ? 'Resuming…' : 'Resume'}
                </Button>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {resumeCountNum}/{maxResume}
                </Badge>
              </span>
            )}
          </div>
          {resumeMut.isError ? (
            <p className="mt-2 text-xs text-red-600 break-all">
              {resumeMut.error instanceof Error ? resumeMut.error.message : 'Resume failed'}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* Stage — textual stepper */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Stage</CardTitle>
          <CardDescription>
            Polls every {TRAINING_POLL_MS}ms while{' '}
            <code className="font-mono text-xs">{ACTIVE_STATES.join(' / ')}</code> — stops at{' '}
            <code className="font-mono text-xs">completed / failed / cancelled</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="mb-2 text-xs font-medium tracking-wide text-[oklch(0.50_0.02_55)]">Main flow</div>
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
                            ? 'bg-[oklch(0.62_0.07_145)] text-white border-transparent shadow-[0_2px_8px_oklch(0.62_0.07_145/0.25)]'
                            : 'bg-[oklch(0.58_0.14_35)] text-white border-transparent shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]'
                          : ''
                      }
                      aria-current={isCurrent ? 'step' : undefined}
                    >
                      {s}
                    </Badge>
                    {idx < FLOW.length - 1 && <span className="text-xs text-[oklch(0.50_0.02_55)]" aria-hidden="true">→</span>}
                  </span>
                )
              })}
              <span className="mx-1 hidden h-px w-6 bg-[oklch(0.92_0.01_75)] sm:inline-block" aria-hidden />
              <Badge
                variant={stateBadge('failed') as never}
                className={job.state === 'failed' ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent' : ''}
                aria-current={job.state === 'failed' ? 'step' : undefined}
              >
                failed
              </Badge>
              <span className="text-xs text-[oklch(0.50_0.02_55)]">terminal</span>
              <span className="mx-1 hidden h-px w-6 bg-[oklch(0.92_0.01_75)] sm:inline-block" aria-hidden />
              <Badge
                variant={stateBadge('cancelling') as never}
                className={job.state === 'cancelling' ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]' : ''}
                aria-current={job.state === 'cancelling' ? 'step' : undefined}
              >
                cancelling
              </Badge>
              <span className="text-xs text-[oklch(0.50_0.02_55)]" aria-hidden="true">→</span>
              <Badge
                variant={stateBadge('cancelled') as never}
                className={job.state === 'cancelled' ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent' : ''}
                aria-current={job.state === 'cancelled' ? 'step' : undefined}
              >
                cancelled
              </Badge>
              <span className="text-xs text-[oklch(0.50_0.02_55)]">terminal</span>
            </div>
            <p className="mt-2 text-xs text-[oklch(0.50_0.02_55)]">
              Training progresses queued <span aria-hidden="true">→</span> provisioning <span aria-hidden="true">→</span> initializing <span aria-hidden="true">→</span> running <span aria-hidden="true">→</span> checkpointing <span aria-hidden="true">→</span> finalizing <span aria-hidden="true">→</span> completed. Failed can exit from any
              active state; cancelling <span aria-hidden="true">→</span> cancelled.
            </p>
            <p className="mt-1 text-xs text-[oklch(0.50_0.02_55)]">
              Current status: <span className="font-semibold text-[oklch(0.58_0.14_35)]">{job.state}</span>
            </p>
            <p className="mt-1 text-xs text-[oklch(0.50_0.02_55)]">Badges show progression; failed is terminal from any active state</p>
          </div>

          <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">
            Status updates automatically.{' '}
            {job.state === 'failed' ? 'You can resume a failed job.' : job.state === 'completed' ? 'Training completed successfully.' : 'Training in progress.'}
          </div>
        </CardContent>
      </Card>

      {/* Raw JSON details  */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Raw</CardTitle>
          <CardDescription>Full job payload — progress/status JSON-lines from NodeAgent when present.</CardDescription>
        </CardHeader>
        <CardContent>
          <details>
            <summary className="cursor-pointer text-xs font-medium text-[oklch(0.50_0.02_55)] hover:text-[oklch(0.21_0.015_55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)] rounded">
              Raw JSON details
            </summary>
            <pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100 font-mono">{JSON.stringify(detailsPayload, null, 2)}</pre>
          </details>
        </CardContent>
      </Card>
    </div>
  )
}
