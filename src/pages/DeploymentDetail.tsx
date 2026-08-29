import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import type { Deployment } from '@/types/api'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

const POLLING_STATES = ['creating', 'provisioning', 'loading', 'cold_starting', 'scaling_down'] as const
const MAIN_FLOW = ['creating', 'provisioning', 'loading', 'ready'] as const
const IDLE_BRANCH = ['idle', 'scaling_down', 'scaled_to_zero'] as const

export function DeploymentDetail() {
  const { id } = useParams<{ id: string }>()
  const { activeOrgId } = useOrg()

  const q = useQuery({
    queryKey: ['deployment', id, activeOrgId],
    queryFn: () => apiFetch<{ deployment: Deployment }>(`/deployments/${id}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!id && !!activeOrgId,
    refetchInterval: (qq) => {
      const data: unknown = qq.state.data
      let s: string | undefined
      if (data && typeof data === 'object' && 'deployment' in data) {
        const rec = data as Record<string, unknown>
        const dep = rec['deployment']
        if (dep && typeof dep === 'object' && dep !== null && 'state' in dep) {
          const st = (dep as Record<string, unknown>)['state']
          if (typeof st === 'string') s = st
        }
      }
      return s && (POLLING_STATES as readonly string[]).includes(s) ? DEPLOYMENT_POLL_MS : false
    },
  })

  if (!activeOrgId) return <div className="text-sm text-zinc-600">Select org.</div>
  if (q.isLoading) return <div className="text-sm text-zinc-500">Loading…</div>
  if (q.isError) {
    const msg = q.error instanceof Error ? q.error.message : 'Failed'
    return <div className="rounded bg-red-50 p-3 text-sm text-red-700">{msg}</div>
  }

  const rawUnknown: unknown = q.data
  let d: Deployment | undefined
  if (rawUnknown && typeof rawUnknown === 'object' && 'deployment' in rawUnknown) {
    const rec = rawUnknown as Record<string, unknown>
    const dep = rec['deployment']
    if (dep && typeof dep === 'object') d = dep as Deployment // wire type mirrors api.ts Deployment
  } else if (rawUnknown && typeof rawUnknown === 'object' && 'data' in rawUnknown) {
    const rec = rawUnknown as Record<string, unknown>
    const inner = rec['data']
    if (inner && typeof inner === 'object' && inner !== null && 'deployment' in inner) {
      const rec2 = inner as Record<string, unknown>
      const dep2 = rec2['deployment']
      if (dep2 && typeof dep2 === 'object') d = dep2 as Deployment // nested {data:{deployment}} shape
    }
  } else if (rawUnknown && typeof rawUnknown === 'object' && rawUnknown !== null && 'id' in rawUnknown && 'state' in rawUnknown) {
    d = rawUnknown as Deployment // bare Deployment shape
  }

  if (!d) return <div className="rounded bg-red-50 p-3 text-sm text-red-700">Deployment not found</div>

  return (
    <div className="space-y-6">
      {/* Header — back Link + serif name + stateBadge */}
      <div className="flex flex-wrap items-center gap-3" aria-live="polite" aria-atomic="true">
        <Link
          to="/deployments"
          className="text-sm text-[oklch(0.50_0.02_55)] underline decoration-[oklch(0.92_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]"
        >
          ← Deployments
        </Link>
        <h1 className="font-serif text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)] text-balance">{d.name}</h1>
        <Badge variant={stateBadge(d.state) as never}>{d.state}</Badge>
        {(POLLING_STATES as readonly string[]).includes(d.state) && (
          <span
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[oklch(0.62_0.07_145)]"
            role="status"
            aria-live="polite"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[oklch(0.62_0.07_145)]" />
            polling <span aria-hidden="true">·</span> {DEPLOYMENT_POLL_MS / 1000}s
          </span>
        )}
        <span className="font-mono text-xs text-[oklch(0.50_0.02_55)] break-all">{d.id}</span>
      </div>

      {/* Meta table */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Details</CardTitle>
          <CardDescription>
            Deployment status and configuration.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-[oklch(0.92_0.01_75)]">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Deployment configuration</caption>
              <thead className="bg-[oklch(0.98_0.012_75)] text-xs text-[oklch(0.42_0.015_55)]">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Field</th>
                  <th scope="col" className="px-3 py-2 font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[oklch(0.50_0.02_55)]">modelId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">{d.modelId}</td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[oklch(0.50_0.02_55)]">versionId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">{d.versionId}</td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[oklch(0.50_0.02_55)]">gpuType × count</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    {d.gpuType} × {d.gpuCount}
                  </td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[oklch(0.50_0.02_55)]">tensor / pipeline</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    TP:{d.tensorParallelSize ?? '—'} PP:{d.pipelineParallelSize ?? '—'}
                  </td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[oklch(0.50_0.02_55)]">idleTimeout</th>
                  <td className="px-3 py-2 font-mono text-xs">{d.idleTimeoutSeconds}s</td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[oklch(0.50_0.02_55)]">endpointUrl</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    {d.endpointUrl ? (
                      <a href={d.endpointUrl} target="_blank" rel="noreferrer" className="underline decoration-[oklch(0.92_0.01_75)] underline-offset-4 hover:text-[oklch(0.21_0.015_55)]">
                        {d.endpointUrl}
                      </a>
                    ) : (
                      <span className="text-[oklch(0.50_0.02_55)]">Available when ready</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-[oklch(0.92_0.01_75)] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[oklch(0.50_0.02_55)]">createdAt</th>
                  <td className="px-3 py-2 font-mono text-xs">{new Date(d.createdAt).toLocaleString()}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {d.state === 'failed' && (
            <div className="mt-3">
              <div className="rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
                <p className="font-serif text-sm font-bold text-red-800">Deployment failed</p>
                <p className="mt-1 text-xs leading-relaxed text-red-700">
                  This deployment is terminal — create a replacement. The state machine has no exit from{' '}
                  <span className="font-mono">failed</span>.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to={`/deployments?modelId=${encodeURIComponent(d.modelId)}&versionId=${encodeURIComponent(d.versionId)}`}
                    className="inline-flex h-8 items-center rounded-xl bg-[oklch(0.58_0.14_35)] px-3 text-xs font-medium text-white shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)] hover:bg-[oklch(0.52_0.14_35)]"
                  >
                    Create replacement
                  </Link>
                  <Link
                    to="/deployments"
                    className="inline-flex h-8 items-center rounded-xl border border-red-200 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    Back to deployments
                  </Link>
                </div>
              </div>
            </div>
          )}
          {d.state === 'cold_starting' && (
            <div className="mt-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3" role="status" aria-live="polite">
                <div className="flex items-center gap-2 text-xs font-medium text-amber-800">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                  Cold start — retrying in ~5s (provisioning)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-amber-700">
                  Autoscaled to zero; next request warms the deployment. Polling every {DEPLOYMENT_POLL_MS / 1000}s.
                </p>
              </div>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              to={`/playground?deployment=${encodeURIComponent(d.name)}`}
              className={`inline-flex h-8 items-center rounded-xl px-3 text-xs font-medium ${['ready', 'idle'].includes(d.state) ? 'bg-[oklch(0.58_0.14_35)] text-white shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)] hover:bg-[oklch(0.52_0.14_35)]' : 'border border-[oklch(0.92_0.01_75)] bg-white text-[oklch(0.50_0.02_55)] cursor-not-allowed opacity-50'}`}
            >
              Playground
            </Link>
            <button
              onClick={() => void q.refetch()}
              className="inline-flex h-8 items-center rounded-xl border border-[oklch(0.92_0.01_75)] bg-white px-3 text-xs font-medium hover:bg-[oklch(0.98_0.012_75)]"
            >
              Refresh
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Stage view textual: horizontal/badge stepper */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Progress</CardTitle>
          <CardDescription>
            Status updates automatically while deploying.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Main flow */}
          <div>
            <div className="mb-2 text-xs font-medium tracking-wide text-[oklch(0.50_0.02_55)]">Main flow</div>
            <div className="flex flex-wrap items-center gap-1.5">
              {MAIN_FLOW.map((s, idx) => (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <Badge
                    variant={stateBadge(s) as never}
                    className={d.state === s ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]' : ''}
                    aria-current={d.state === s ? 'step' : undefined}
                  >
                    {s}
                  </Badge>
                  {idx < MAIN_FLOW.length - 1 && <span className="text-xs text-[oklch(0.50_0.02_55)]" aria-hidden="true">→</span>}
                </span>
              ))}
              <span className="mx-1 text-xs text-[oklch(0.92_0.01_75)]">|</span>
              <Badge
                variant={stateBadge('cold_starting') as never}
                className={d.state === 'cold_starting' ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]' : ''}
              >
                cold_starting
              </Badge>
              <span className="text-xs text-[oklch(0.50_0.02_55)]"><span aria-hidden="true">→</span> provisioning</span>
              <span className="mx-1 text-xs text-[oklch(0.92_0.01_75)]">|</span>
              <Badge
                variant={stateBadge('failed') as never}
                className={d.state === 'failed' ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent' : ''}
              >
                failed
              </Badge>
            </div>
          </div>

          {/* Idle branch */}
          <div>
            <div className="mb-2 text-xs font-medium tracking-wide text-[oklch(0.50_0.02_55)]">Auto-scaling</div>
            <div className="flex flex-wrap items-center gap-1.5">
              {IDLE_BRANCH.map((s, idx) => (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <Badge
                    variant={stateBadge(s) as never}
                    className={d.state === s ? 'bg-[oklch(0.58_0.14_35)] text-white border-transparent shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]' : ''}
                    aria-current={d.state === s ? 'step' : undefined}
                  >
                    {s}
                  </Badge>
                  {idx < IDLE_BRANCH.length - 1 && <span className="text-xs text-[oklch(0.50_0.02_55)]" aria-hidden="true">→</span>}
                </span>
              ))}
              <span className="ml-2 text-xs text-[oklch(0.50_0.02_55)]">Auto-scales to zero when idle <span aria-hidden="true">·</span> Warms instantly on next request</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Raw JSON inside Card */}
      <Card className="rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]">
        <CardHeader>
          <CardTitle className="font-serif">Raw payload</CardTitle>
          <CardDescription>Diagnostics — full deployment JSON for debugging.</CardDescription>
        </CardHeader>
        <CardContent>
          <details>
            <summary className="cursor-pointer text-xs font-medium text-[oklch(0.50_0.02_55)] hover:text-[oklch(0.21_0.015_55)]">Raw JSON</summary>
            <pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100 font-mono">{JSON.stringify(d, null, 2)}</pre>
          </details>
        </CardContent>
      </Card>
    </div>
  )
}
