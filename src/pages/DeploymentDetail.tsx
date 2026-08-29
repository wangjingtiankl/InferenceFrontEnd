import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { JsonViewer } from '@/components/JsonViewer'
import { formatDateTime } from '@/lib/unwrap'
import { ChevronLeft, ChevronRight } from '@/components/ui/icon'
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

  if (!activeOrgId) return <div className="text-sm text-ink-muted">Select org.</div>
  if (q.isLoading) return <div className="text-sm text-ink-muted">Loading…</div>
  if (q.isError) {
    const msg = q.error instanceof Error ? q.error.message : 'Failed'
    return <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{msg}</div>
  }

  const rawUnknown: unknown = q.data
  let d: Deployment | undefined
  if (rawUnknown && typeof rawUnknown === 'object' && 'deployment' in rawUnknown) {
    const rec = rawUnknown as Record<string, unknown>
    const dep = rec['deployment']
    if (dep && typeof dep === 'object') d = dep as Deployment
  } else if (rawUnknown && typeof rawUnknown === 'object' && 'data' in rawUnknown) {
    const rec = rawUnknown as Record<string, unknown>
    const inner = rec['data']
    if (inner && typeof inner === 'object' && inner !== null && 'deployment' in inner) {
      const rec2 = inner as Record<string, unknown>
      const dep2 = rec2['deployment']
      if (dep2 && typeof dep2 === 'object') d = dep2 as Deployment
    }
  } else if (rawUnknown && typeof rawUnknown === 'object' && rawUnknown !== null && 'id' in rawUnknown && 'state' in rawUnknown) {
    d = rawUnknown as Deployment
  }

  if (!d) return <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">Deployment not found</div>

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
        <Link to="/deployments" className="rounded-lg px-1 py-0.5 hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay">
          部署<span aria-hidden="true"> · </span>Deployments
        </Link>
        <span aria-hidden="true" className="text-ink-muted">
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
        </span>
        <span aria-current="page" className="max-w-[28ch] truncate font-medium text-ink" title={d.name}>
          {d.name}
        </span>
      </nav>

      <div className="flex flex-wrap items-center gap-3" aria-live="polite" aria-atomic="true">
        <Link
          to="/deployments"
          aria-label="返回部署列表"
          className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-ink-muted hover:bg-surface-sunken hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay shrink-0"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          返回部署
        </Link>
        <h1 className="font-serif text-2xl font-bold tracking-tight text-ink text-balance">{d.name}</h1>
        <span key={d.state} className="motion-status inline-flex">
          <Badge variant={stateBadge(d.state) as never}>{d.state}</Badge>
        </span>
        {(POLLING_STATES as readonly string[]).includes(d.state) && (
          <span
            className="inline-flex items-center gap-1.5 font-mono text-xs text-sage"
            role="status"
            aria-live="polite"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sage" aria-hidden="true" />
            polling <span aria-hidden="true">·</span> {DEPLOYMENT_POLL_MS / 1000}s
          </span>
        )}
        <span className="font-mono text-xs text-ink-muted break-all">{d.id}</span>
      </div>

      <Card variant="result">
        <CardHeader>
          <CardTitle>Details</CardTitle>
          <CardDescription>Deployment status and configuration.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Deployment configuration</caption>
              <thead className="bg-surface-sunken text-xs text-ink-subtle">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Field</th>
                  <th scope="col" className="px-3 py-2 font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">modelId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">{d.modelId}</td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">versionId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">{d.versionId}</td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">gpuType × count</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    {d.gpuType} × {d.gpuCount}
                  </td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">tensor / pipeline</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    TP:{d.tensorParallelSize ?? '—'} PP:{d.pipelineParallelSize ?? '—'}
                  </td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">idleTimeout</th>
                  <td className="px-3 py-2 font-mono text-xs">{d.idleTimeoutSeconds}s</td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">endpointUrl</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    {d.endpointUrl ? (
                      <a href={d.endpointUrl} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-4 hover:text-ink">
                        {d.endpointUrl}
                      </a>
                    ) : (
                      <span className="text-ink-muted">Available when ready</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-ink-muted">createdAt</th>
                  <td className="px-3 py-2 font-mono text-xs">{formatDateTime(d.createdAt)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {d.state === 'failed' && (
            <div className="mt-3">
              <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4" role="alert">
                <p className="font-serif text-sm font-bold text-destructive">Deployment failed</p>
                <p className="mt-1 text-xs leading-relaxed text-destructive">
                  This deployment is terminal — create a replacement. The state machine has no exit from{' '}
                  <span className="font-mono">failed</span>.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to={`/deployments?modelId=${encodeURIComponent(d.modelId)}&versionId=${encodeURIComponent(d.versionId)}`}
                    className="inline-flex h-8 items-center rounded-xl bg-clay px-3 text-xs font-medium text-white shadow-clay-glow hover:bg-clay/90"
                  >
                    Create replacement
                  </Link>
                  <Link
                    to="/deployments"
                    className="inline-flex h-8 items-center rounded-xl border border-destructive/20 bg-surface px-3 text-xs font-medium text-destructive hover:bg-destructive/5"
                  >
                    Back to deployments
                  </Link>
                </div>
              </div>
            </div>
          )}
          {d.state === 'cold_starting' && (
            <div className="mt-3">
              <div className="rounded-xl border border-clay/20 bg-clay/5 p-3" role="status" aria-live="polite">
                <div className="flex items-center gap-2 text-xs font-medium text-clay">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-clay" aria-hidden="true" />
                  Cold start — retrying in ~5s (provisioning)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-clay">
                  Autoscaled to zero; next request warms the deployment. Polling every {DEPLOYMENT_POLL_MS / 1000}s.
                </p>
              </div>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              to={`/playground?deployment=${encodeURIComponent(d.name)}`}
              className={`inline-flex h-8 items-center rounded-xl px-3 text-xs font-medium ${['ready', 'idle'].includes(d.state) ? 'bg-clay text-white shadow-clay-glow hover:bg-clay/90' : 'border border-line bg-surface text-ink-muted cursor-not-allowed opacity-50'}`}
            >
              Playground
            </Link>
            <button
              onClick={() => void q.refetch()}
              className="inline-flex h-8 items-center rounded-xl border border-line bg-surface px-3 text-xs font-medium hover:bg-surface-sunken"
            >
              Refresh
            </button>
          </div>
        </CardContent>
      </Card>

      <Card variant="result">
        <CardHeader>
          <CardTitle>Progress</CardTitle>
          <CardDescription>Status updates automatically while deploying.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="mb-2 text-xs font-medium tracking-wide text-ink-muted">Main flow</div>
            <div className="flex flex-wrap items-center gap-1.5">
              {MAIN_FLOW.map((s, idx) => (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <Badge
                    variant={stateBadge(s) as never}
                    className={d.state === s ? 'bg-clay text-white border-transparent shadow-clay-glow' : ''}
                    aria-current={d.state === s ? 'step' : undefined}
                  >
                    {s}
                  </Badge>
                  {idx < MAIN_FLOW.length - 1 && <span className="text-xs text-ink-muted" aria-hidden="true">→</span>}
                </span>
              ))}
              <span className="mx-1 text-xs text-line">|</span>
              <Badge
                variant={stateBadge('cold_starting') as never}
                className={d.state === 'cold_starting' ? 'bg-clay text-white border-transparent shadow-clay-glow' : ''}
                aria-current={d.state === 'cold_starting' ? 'step' : undefined}
              >
                cold_starting
              </Badge>
              <span className="text-xs text-ink-muted"><span aria-hidden="true">→</span> provisioning</span>
              <span className="mx-1 text-xs text-line">|</span>
              <Badge
                variant={stateBadge('failed') as never}
                className={d.state === 'failed' ? 'bg-clay text-white border-transparent' : ''}
                aria-current={d.state === 'failed' ? 'step' : undefined}
              >
                failed
              </Badge>
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-medium tracking-wide text-ink-muted">Auto-scaling</div>
            <div className="flex flex-wrap items-center gap-1.5">
              {IDLE_BRANCH.map((s, idx) => (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <Badge
                    variant={stateBadge(s) as never}
                    className={d.state === s ? 'bg-clay text-white border-transparent shadow-clay-glow' : ''}
                    aria-current={d.state === s ? 'step' : undefined}
                  >
                    {s}
                  </Badge>
                  {idx < IDLE_BRANCH.length - 1 && <span className="text-xs text-ink-muted" aria-hidden="true">→</span>}
                </span>
              ))}
              <span className="ml-2 text-xs text-ink-muted">Auto-scales to zero when idle <span aria-hidden="true">·</span> Warms instantly on next request</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <JsonViewer data={d} title="Raw payload" defaultCollapsed variant="reference" collapsedLabel="Diagnostics — full deployment JSON for debugging" />
    </div>
  )
}
