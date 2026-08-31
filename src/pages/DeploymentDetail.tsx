import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { JsonViewer } from '@/components/JsonViewer'
import { ChevronLeft, ChevronRight } from '@/components/ui/icon'
import { CopyableId } from '@/components/CopyableId'
import { idDisplayProps } from '@/lib/unwrap'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import type { Deployment } from '@/types/api'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

const POLLING_STATES = ['creating', 'provisioning', 'loading', 'cold_starting', 'scaling_down'] as const
const MAIN_FLOW = ['creating', 'provisioning', 'loading', 'ready'] as const
const IDLE_BRANCH = ['idle', 'scaling_down', 'scaled_to_zero'] as const
const AUX_STATES = ['cold_starting', 'failed'] as const

const STATE_DESCRIPTIONS: Record<string, string> = {
  creating: 'initializing deployment record',
  provisioning: 'acquiring GPU pool',
  loading: 'runtime loading',
  ready: 'serving — inference live',
  idle: 'idle — awaiting traffic',
  scaling_down: 'draining 30s',
  scaled_to_zero: 'autoscaled to zero — cold start on next request',
  cold_starting: 'warming — re-provisioning',
  failed: 'terminal — create replacement',
}

function formatDateTime(value: unknown): string {
  if (value == null || value === '') return '—'
  const d = new Date(String(value))
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
}

export function DeploymentDetail() {
  const { id } = useParams<{ id: string }>()
  const { activeOrgId } = useOrg()

  const q = useQuery({
    queryKey: ['deployment', id, activeOrgId],
    queryFn: async (): Promise<Deployment> => {
      const r = await apiFetch<{ deployment: Deployment } | Deployment>(`/deployments/${id}`, { orgId: activeOrgId ?? undefined })
      if (r && typeof r === 'object' && 'deployment' in r) {
        const rec = r as Record<string, unknown>
        const dep = rec.deployment
        if (dep && typeof dep === 'object') return dep as Deployment
      }
      return r as Deployment
    },
    enabled: !!id && !!activeOrgId,
    refetchInterval: (qq) => {
      const dep = qq.state.data as Deployment | undefined
      const s = dep?.state
      return s && (POLLING_STATES as readonly string[]).includes(s) ? DEPLOYMENT_POLL_MS : false
    },
  })

  if (!activeOrgId) return <div className="text-sm text-[#A1A1AA]">Select org.</div>
  if (q.isLoading) return <div className="text-sm text-[#A1A1AA]">Loading…</div>
  if (q.isError) {
    const err = q.error as unknown
    const isApi = err instanceof ApiError
    const code = isApi ? err.code : 'http.error'
    const status = isApi ? err.status : 0
    const message = err instanceof Error ? err.message : 'Failed'
    const displayCode = `${code}: ${message}`
    const nameProps = idDisplayProps(id ?? '', { len: 12 })
    return (
      <div className="space-y-3">
        <div
          className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-4"
          role="alert"
          aria-live="assertive"
        >
          <p className="font-mono text-xs font-semibold text-[#ef4444]">
            {status ? `${status} ` : ''}{displayCode}
          </p>
          <p className="mt-1 text-xs leading-5 text-[#ef4444]">
            {status === 404 ? 'Not found — cross-org access returns 404 not 403 (single-mechanism isolation).' : 'Failed to load deployment.'}
          </p>
          {status === 404 ? <p lang="zh-CN" className="mt-1 text-xs leading-5 text-[#A1A1AA]">可用ID：可从 /deployments 列表复制</p> : null}
          <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="text-[#A1A1AA]">requested</span>
            <CopyableId id={id} len={12} />
            <span className="text-[#A1A1AA]" title={nameProps.title}>{nameProps.short}</span>
          </div>
          <div className="mt-3">
            <Link to="/deployments" className="inline-flex h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-3 text-xs font-medium hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">
              Back to deployments
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const d: Deployment | undefined = q.data as Deployment | undefined

  if (!d) {
    const nameProps = idDisplayProps(id ?? '', { len: 12 })
    return (
      <div className="space-y-3">
        <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-4" role="alert">
          <p className="font-mono text-xs font-semibold text-[#ef4444]">404 deployment-lifecycle.DEPLOYMENT_NOT_FOUND: Deployment not found</p>
          <p lang="zh-CN" className="mt-1 text-xs leading-5 text-[#A1A1AA]">可用ID：可从 /deployments 列表复制</p>
          <div className="mt-2 flex items-center gap-2 font-mono text-xs">
            <CopyableId id={id} len={12} />
            <span className="text-[#A1A1AA]" title={nameProps.title}>{nameProps.short}</span>
          </div>
          <div className="mt-3">
            <Link to="/deployments" className="inline-flex h-8 items-center rounded-full border border-[#222225] bg-[#111113] px-3 text-xs font-medium hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">
              Back to deployments
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const isPolling = (POLLING_STATES as readonly string[]).includes(d.state)
  const activeState = d.state

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-[#A1A1AA]">
        <Link to="/deployments" className="rounded-none px-1 py-0.5 hover:bg-[#0a0a0a] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">
          部署<span aria-hidden="true"> · </span>Deployments
        </Link>
        <span aria-hidden="true" className="text-[#A1A1AA]">
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
        </span>
        <span aria-current="page" className="max-w-[28ch] truncate font-medium text-[#FAFAFA]" title={d.name}>
          {d.name}
        </span>
      </nav>

      <div className="flex flex-wrap items-center gap-3" aria-live="polite" aria-atomic="true">
        <Link
          to="/deployments"
          aria-label="返回部署列表"
          className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-none border border-[#222225] bg-[#111113] px-3 text-sm font-medium text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] shrink-0"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          返回部署
        </Link>
        <h1 className="font-serif text-2xl font-bold tracking-tight text-[#FAFAFA] text-balance">{d.name}</h1>
        <span key={d.state} className="motion-status inline-flex">
          <Badge variant={stateBadge(d.state) as never}>{d.state}</Badge>
        </span>
        <div className="flex min-h-[20px] items-center gap-2 font-mono text-xs" aria-live="polite" aria-atomic="true">
          <span
            className={`inline-flex items-center gap-1.5 ${(POLLING_STATES as readonly string[]).includes(d.state) ? 'text-[#6366F1]' : 'invisible'} motion-safe:transition-opacity motion-reduce:transition-none`}
            role="status"
            aria-hidden={!((POLLING_STATES as readonly string[]).includes(d.state))}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
            polling <span aria-hidden="true">·</span> {DEPLOYMENT_POLL_MS / 1000}s
          </span>
          <span className="sr-only">{(POLLING_STATES as readonly string[]).includes(d.state) ? `Polling every ${DEPLOYMENT_POLL_MS / 1000} seconds` : 'Idle'}</span>
        </div>
        <span className="flex items-center gap-2 font-mono text-xs text-[#A1A1AA] break-all">
          <CopyableId id={d.id} len={8} />
          <span className="hidden sm:inline" title={idDisplayProps(d.name).title}>
            <CopyableId id={d.name} len={12} />
          </span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-none border border-[#222225] bg-[#111113] px-3 py-2 font-mono text-xs">
        <span className="text-[#A1A1AA]">deployment name</span>
        <span className="font-medium text-[#FAFAFA] break-all" title={idDisplayProps(d.name).title}>{d.name}</span>
        <CopyableId id={d.name} len={16} />
        <span className="ml-auto text-[#A1A1AA] hidden sm:inline">model field = deployment name not id · credentials omit</span>
      </div>

      <Card variant="result">
        <CardHeader>
          <CardTitle>Details</CardTitle>
          <CardDescription>Deployment status and configuration.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-none border border-[#222225]">
            <table className="min-w-[720px] w-full text-left text-sm">
              <caption className="sr-only">Deployment configuration</caption>
              <thead className="bg-[#0a0a0a] text-xs text-[#FAFAFA] font-mono">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">Field</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#222225] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[#A1A1AA]">modelId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">{d.modelId}</td>
                </tr>
                <tr className="border-b border-[#222225] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[#A1A1AA]">versionId</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">{d.versionId}</td>
                </tr>
                <tr className="border-b border-[#222225] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[#A1A1AA]">gpuType × count</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    {d.gpuType} × {d.gpuCount}
                  </td>
                </tr>
                <tr className="border-b border-[#222225] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[#A1A1AA]">tensor / pipeline</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    TP:{d.tensorParallelSize ?? '—'} PP:{d.pipelineParallelSize ?? '—'}
                  </td>
                </tr>
                <tr className="border-b border-[#222225] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[#A1A1AA]">idleTimeout</th>
                  <td className="px-3 py-2 font-mono text-xs">{d.idleTimeoutSeconds}s</td>
                </tr>
                <tr className="border-b border-[#222225] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[#A1A1AA]">endpointUrl</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    {d.endpointUrl ? (
                      <a href={d.endpointUrl} target="_blank" rel="noreferrer" className="underline decoration-[#222225] underline-offset-4 hover:text-[#FAFAFA]">
                        {d.endpointUrl}
                      </a>
                    ) : (
                      <span className="text-[#A1A1AA]">Available when ready</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-[#222225] last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-[#A1A1AA]">createdAt</th>
                  <td className="px-3 py-2 font-mono text-xs">{formatDateTime(d.createdAt)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {d.state === 'failed' && (
            <div className="mt-3">
              <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-4" role="alert">
                <p className="font-serif text-sm font-bold text-[#ef4444]">Deployment failed</p>
                <p className="mt-1 text-xs leading-relaxed text-[#ef4444]">
                  This deployment is terminal — create a replacement. The state machine has no exit from{' '}
                  <span className="font-mono">failed</span>.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to={`/deployments?modelId=${encodeURIComponent(d.modelId)}&versionId=${encodeURIComponent(d.versionId)}`}
                    className="inline-flex h-8 items-center rounded-none bg-[#6366F1] px-3 text-xs font-medium text-white shadow-none hover:bg-[#6366F1]/90"
                  >
                    Create replacement
                  </Link>
                  <Link
                    to="/deployments"
                    className="inline-flex h-8 items-center rounded-none border border-[#ef4444]/20 bg-[#111113] px-3 text-xs font-medium text-[#ef4444] hover:bg-[#ef4444]/10"
                  >
                    Back to deployments
                  </Link>
                </div>
              </div>
            </div>
          )}
          {d.state === 'cold_starting' && (
            <div className="mt-3">
              <div className="rounded-none border border-[#6366F1]/20 bg-[#6366F1]/10 p-3" role="status" aria-live="polite">
                <div className="flex items-center gap-2 text-xs font-medium text-[#6366F1]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#6366F1]" aria-hidden="true" />
                  Cold start — retrying in ~5s (provisioning)
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6366F1]">
                  Autoscaled to zero; next request warms the deployment. Polling every {DEPLOYMENT_POLL_MS / 1000}s.
                </p>
              </div>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              to={`/playground?deployment=${encodeURIComponent(d.name)}`}
              className={`inline-flex h-8 items-center rounded-none px-3 text-xs font-medium ${['ready', 'idle'].includes(d.state) ? 'bg-[#6366F1] text-white shadow-none hover:bg-[#6366F1]/90' : 'border border-[#222225] bg-[#111113] text-[#A1A1AA] cursor-not-allowed opacity-50'}`}
            >
              Playground
            </Link>
            <button
              onClick={() => void q.refetch()}
              className="inline-flex h-8 items-center rounded-none border border-[#222225] bg-[#111113] px-3 text-xs font-medium hover:bg-[#0a0a0a]"
            >
              Refresh
            </button>
          </div>
        </CardContent>
      </Card>

      <Card variant="result">
        <CardHeader>
          <CardTitle>Progress</CardTitle>
          <CardDescription>Status updates automatically while deploying — polling {DEPLOYMENT_POLL_MS / 1000}s without layout shift.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex min-h-[20px] items-center gap-2 font-mono text-xs" aria-live="polite" aria-atomic="true">
            <span className={`inline-flex items-center gap-1.5 ${(POLLING_STATES as readonly string[]).includes(d.state) ? 'text-[#6366F1]' : 'invisible'} motion-safe:transition-opacity motion-reduce:transition-none`} role="status">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              polling <span aria-hidden="true">·</span> {DEPLOYMENT_POLL_MS / 1000}s
            </span>
            <span className="font-mono text-xs text-[#A1A1AA]">state via <span className="font-semibold">stateBadge</span> — {d.state}</span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium tracking-wide text-[#A1A1AA]">Main flow — creating → provisioning → loading → ready</div>
            <BlueprintGrid className="gap-px bg-[#222225] rounded-none overflow-hidden" cols={2}>
              {MAIN_FLOW.map((s, idx) => {
                const n = String(idx + 1).padStart(2, '0')
                const active = activeState === s
                return (
                  <NumberedRow
                    key={s}
                    num={n}
                    title={s}
                    description={STATE_DESCRIPTIONS[s]}
                    className={active ? 'bg-[#6366F1]/10 focus-visible:ring-[#6366F1]' : 'focus-visible:ring-[#6366F1]'}
                  >
                    <span className="mt-1 inline-flex">
                      <Badge variant={stateBadge(s) as never} className={active ? 'ring-1 ring-[#6366F1]/20' : '' + ' font-mono text-xs'}>{s}</Badge>
                    </span>
                  </NumberedRow>
                )
              })}
            </BlueprintGrid>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium tracking-wide text-[#A1A1AA]">Auto-scaling — idle branch</div>
            <BlueprintGrid className="gap-px bg-[#222225] rounded-none overflow-hidden" cols={2}>
              {IDLE_BRANCH.map((s, idx) => {
                const n = String(MAIN_FLOW.length + idx + 1).padStart(2, '0')
                const active = activeState === s
                return (
                  <NumberedRow
                    key={s}
                    num={n}
                    title={s}
                    description={STATE_DESCRIPTIONS[s]}
                    className={active ? 'bg-[#6366F1]/10 focus-visible:ring-[#6366F1]' : 'focus-visible:ring-[#6366F1]'}
                  >
                    <span className="mt-1 inline-flex">
                      <Badge variant={stateBadge(s) as never} className="font-mono text-xs">{s}</Badge>
                    </span>
                  </NumberedRow>
                )
              })}
              {AUX_STATES.map((s, idx) => {
                const n = String(MAIN_FLOW.length + IDLE_BRANCH.length + idx + 1).padStart(2, '0')
                const active = activeState === s
                return (
                  <NumberedRow
                    key={s}
                    num={n}
                    title={s}
                    description={STATE_DESCRIPTIONS[s]}
                    className={active ? 'bg-[#6366F1]/10 focus-visible:ring-[#6366F1]' : 'focus-visible:ring-[#6366F1]'}
                  >
                    <span className="mt-1 inline-flex">
                      <Badge variant={stateBadge(s) as never} className="font-mono text-xs">{s}</Badge>
                    </span>
                  </NumberedRow>
                )
              })}
            </BlueprintGrid>
            <p className="font-mono text-xs text-[#A1A1AA]">Auto-scales to zero when idle <span aria-hidden="true">·</span> Warms instantly on next request — cold_starting retries provisioning.</p>
          </div>
        </CardContent>
      </Card>

      <JsonViewer data={d} title="Raw payload" defaultCollapsed variant="reference" collapsedLabel="Diagnostics — full deployment JSON for debugging" />
    </div>
  )
}
