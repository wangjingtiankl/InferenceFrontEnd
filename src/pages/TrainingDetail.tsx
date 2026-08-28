import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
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

export function TrainingDetail() {
  const { id } = useParams<{ id: string }>()
  const { activeOrgId } = useOrg()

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

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>
  if (q.isLoading) return <div className="text-sm text-zinc-500">Loading…</div>
  if (q.isError) {
    const msg = q.error instanceof Error ? q.error.message : 'Failed'
    return <div className="rounded bg-red-50 p-3 text-sm text-red-700">{msg}</div>
  }

  const data = q.data as { job: TrainingJob; progress?: unknown; status?: unknown } | undefined
  const job = data?.job as TrainingJob & {
    sourceJobId?: string | null
    resumeCount?: number
    spec?: Record<string, unknown> & { sourceJobId?: string; resumeCount?: number }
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

  return (
    <div className="space-y-6">
      {/* Header — back Link + serif job id mono + stateBadge */}
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/training"
          className="text-sm text-[oklch(0.50_0.02_55)] underline decoration-[oklch(0.92_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]"
        >
          ← Training
        </Link>
        <h1 className="font-serif text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)] text-balance">
          Training job
        </h1>
        <span className="font-mono text-xs text-[oklch(0.50_0.02_55)] break-all">{job.id}</span>
        <Badge variant={stateBadge(job.state) as never}>{job.state}</Badge>
      </div>

      {/* Meta */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Meta</CardTitle>
          <CardDescription>
            Training 10-state — <code className="font-mono text-xs">queued → provisioning → initializing → running → checkpointing → finalizing → completed</code> plus{' '}
            <code className="font-mono text-xs">failed / cancelling → cancelled</code> · poll {TRAINING_POLL_MS}ms while active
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
                  <td className="px-3 py-2 font-mono text-xs break-all">{job.baseModelId}</td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">baseVersionId</td>
                  <td className="px-3 py-2 font-mono text-xs break-all">{job.baseVersionId}</td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">datasetId</td>
                  <td className="px-3 py-2 font-mono text-xs break-all">{job.datasetId}</td>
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
                  <td className="px-3 py-2 font-mono text-xs break-all">{sourceJobId ?? '—'}</td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">outputVersionId</td>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    {job.outputVersionId ? (
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <span>{job.outputVersionId}</span>
                        {job.state === 'completed' && (
                          <Link
                            to={`/models/${job.baseModelId}`}
                            className="underline decoration-[oklch(0.92_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]"
                          >
                            view version (fine_tune lineage)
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
                  <td className="px-3 py-2 font-mono text-xs">{resumeCount ?? '—'}</td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <td className="px-3 py-2 text-[oklch(0.50_0.02_55)]">created / updated</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {new Date(job.createdAt).toLocaleString()} / {new Date(job.updatedAt).toLocaleString()}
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
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => void q.refetch()}
              className="inline-flex h-8 items-center rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 text-xs font-medium hover:bg-[oklch(0.98_0.012_75)]"
            >
              Refresh
            </button>
          </div>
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
              {FLOW.map((s, idx) => (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <Badge
                    variant={stateBadge(s) as never}
                    className={job.state === s ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]' : ''}
                    aria-current={job.state === s ? 'step' : undefined}
                  >
                    {s}
                  </Badge>
                  {idx < FLOW.length - 1 && <span className="text-xs text-[oklch(0.50_0.02_55)]">→</span>}
                </span>
              ))}
              <span className="mx-1 text-xs text-[oklch(0.92_0.01_75)]">|</span>
              <Badge
                variant={stateBadge('failed') as never}
                className={job.state === 'failed' ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent' : ''}
                aria-current={job.state === 'failed' ? 'step' : undefined}
              >
                failed
              </Badge>
              <span className="text-xs text-[oklch(0.50_0.02_55)]">terminal</span>
              <span className="mx-1 text-xs text-[oklch(0.92_0.01_75)]">|</span>
              <Badge
                variant={stateBadge('cancelling') as never}
                className={job.state === 'cancelling' ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]' : ''}
                aria-current={job.state === 'cancelling' ? 'step' : undefined}
              >
                cancelling
              </Badge>
              <span className="text-xs text-[oklch(0.50_0.02_55)]">→</span>
              <Badge
                variant={stateBadge('cancelled') as never}
                className={job.state === 'cancelled' ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent' : ''}
                aria-current={job.state === 'cancelled' ? 'step' : undefined}
              >
                cancelled
              </Badge>
              <span className="text-xs text-[oklch(0.50_0.02_55)]">terminal</span>
            </div>
            <p className="mt-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">
              queued → provisioning → initializing → running → checkpointing → finalizing → completed (fine_tune output). Current{' '}
              <span className="font-semibold text-[oklch(0.58_0.14_35)]">{job.state}</span> highlighted clay — status is textual (badge label), never color-only.
            </p>
          </div>

          <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-3 font-mono text-xs leading-relaxed text-[oklch(0.50_0.02_55)]">
            Current: <span className="font-semibold text-[oklch(0.21_0.015_55)]">{job.state}</span> — polling{' '}
            {(ACTIVE_STATES as readonly string[]).includes(job.state) ? `every ${TRAINING_POLL_MS}ms` : 'stopped (terminal)'} · checkpointing ↔ running via resume · failed → initializing via resume (OOM non-recoverable).
          </div>
        </CardContent>
      </Card>

      {/* Raw JSON details — pre zinc-900 */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Raw</CardTitle>
          <CardDescription>Full job payload — progress/status JSON-lines from NodeAgent when present.</CardDescription>
        </CardHeader>
        <CardContent>
          <details open>
            <summary className="cursor-pointer text-xs font-medium text-[oklch(0.50_0.02_55)] hover:text-[oklch(0.21_0.015_55)]">
              Raw JSON details
            </summary>
            <pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100 font-mono">{JSON.stringify(detailsPayload, null, 2)}</pre>
          </details>
        </CardContent>
      </Card>
    </div>
  )
}
