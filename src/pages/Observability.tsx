import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { ApiError, apiFetch } from '@/lib/api'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, stateBadge } from '@/components/ui/badge'
import { defaultRange } from '@/lib/utils'
import { JsonViewer } from '@/components/JsonViewer'
import { GroupedStatusDistribution } from '@/components/charts/StatusDistributionChart'
import { unwrapEnvelope as unwrapShared, pickArray as pickArrayShared, shortIdMiddle } from '@/lib/unwrap'
import { PieChart, Activity } from '@/components/ui/icon'
import type { Deployment, TrainingJob } from '@/types/api'

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return `${error.code ?? `http.${error.status}`}: ${error.message}`
  if (error instanceof Error) return error.message
  return String(error)
}

function safeSlice(v: unknown): string {
  // prefer shared helper but keep local for colr parity; use shortIdMiddle when long
  const s = String(v ?? '')
  if (!s) return '—'
  if (s.length <= 8) return s
  return shortIdMiddle(s, 4, 4)
}

function safeDate(v: unknown): string {
  if (v == null || v === '') return '—'
  try {
    const d = new Date(String(v))
    if (Number.isNaN(d.getTime())) return String(v)
    // deterministic UTC via ISO slice to avoid locale variance, but keep UTC suffix for observability
    return d.toISOString().slice(0, 19).replace('T', ' ') + ' UTC'
  } catch {
    return String(v ?? '—')
  }
}

function getAdvancedGranted(raw: unknown): boolean | undefined {
  const candidates: unknown[] = [raw, unwrapShared(raw)]
  for (const src of candidates) {
    if (src && typeof src === 'object') {
      const r = src as Record<string, unknown>
      const adv = r.advancedAccess as unknown
      if (adv && typeof adv === 'object') {
        const g = (adv as Record<string, unknown>).granted
        if (typeof g === 'boolean') return g
      }
      if (r.data && typeof r.data === 'object') {
        const inner = (r.data as Record<string, unknown>).advancedAccess as unknown
        if (inner && typeof inner === 'object') {
          const g2 = (inner as Record<string, unknown>).granted
          if (typeof g2 === 'boolean') return g2
        }
      }
    }
  }
  return undefined
}

function isEmptyData(data: unknown): boolean {
  if (data == null) return true
  if (Array.isArray(data)) return data.length === 0
  if (typeof data === 'object') {
    const r = data as Record<string, unknown>
    const keys = Object.keys(r)
    if (keys.length === 0) return true
    if (keys.length === 1) {
      const inner = r[keys[0] as string]
      if (inner == null) return true
      if (Array.isArray(inner)) return inner.length === 0
      if (typeof inner === 'object' && Object.keys(inner as object).length === 0) return true
    }
  }
  return false
}

function pickArray(raw: unknown, key: string): unknown[] {
  // delegate to shared for consistency, fallback to local nuance
  const shared = pickArrayShared(raw, key)
  if (shared.length > 0) return shared
  if (raw == null) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw !== 'object') return []
  const r = raw as Record<string, unknown>
  if (Array.isArray(r[key])) return r[key] as unknown[]
  if ('data' in r) {
    const d = r.data
    if (Array.isArray(d)) return d as unknown[]
    if (d && typeof d === 'object') {
      const dr = d as Record<string, unknown>
      if (Array.isArray(dr[key])) return dr[key] as unknown[]
      if (Array.isArray(dr.data)) return dr.data as unknown[]
      if (dr.data && typeof dr.data === 'object') {
        const inner = dr.data as Record<string, unknown>
        if (Array.isArray(inner[key])) return inner[key] as unknown[]
        if (Array.isArray(inner.data)) return inner.data as unknown[]
      }
    }
  }
  return []
}

function extractDeployments(raw: unknown): Deployment[] {
  return pickArray(raw, 'deployments') as Deployment[]
}

function extractJobs(raw: unknown): TrainingJob[] {
  return pickArray(raw, 'jobs') as TrainingJob[]
}

function SummaryBar({ summary, keys }: { summary: string | null; keys: string }) {
  if (!summary && !keys) return null
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface-sunken px-3 py-2 font-mono text-xs text-ink">
      <span className="font-semibold">{summary ?? '—'}</span>
      {keys ? (
        <span className="text-ink-muted">
          <span aria-hidden="true">·</span> {keys}
        </span>
      ) : null}
      <span className="ml-auto text-ink-muted">Data</span>
    </div>
  )
}

function KeyValueGrid({ data }: { data: unknown }) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const entries = Object.entries(data as Record<string, unknown>).slice(0, 12)
  if (entries.length === 0) return null
  return (
    <div className="overflow-hidden rounded-card border border-line">
      <div className="grid grid-cols-1 divide-y divide-line">
        {entries.map(([k, v]) => {
          let display: string
          if (v == null) display = '—'
          else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') display = String(v)
          else if (Array.isArray(v)) display = `${v.length} items`
          else if (typeof v === 'object') {
            try {
              const s = JSON.stringify(v)
              display = s.length > 80 ? `${s.slice(0, 80)}…` : s
            } catch {
              display = '[object]'
            }
          } else display = String(v)
          const isLong = display.length > 60
          return (
            <div key={k} className="flex items-start justify-between gap-3 px-3 py-2 text-xs">
              <span className="shrink-0 font-mono font-medium text-ink">{k}</span>
              <span
                className={`text-right font-mono text-ink-muted ${isLong ? 'break-all' : 'max-w-[60%] truncate'}`}
                title={display}
              >
                {display}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function DeploymentMeta({ data }: { data: unknown }) {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : null
  if (!d) return null
  const status = (d.state ?? d.status ?? d.lifecycleState) as string | undefined
  const createdAt = d.createdAt as string | undefined
  const name = d.name as string | undefined
  const id = (d.id ?? d.deploymentId) as string | undefined
  if (!status && !createdAt && !name && !id) return null
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface px-3 py-2 text-xs">
      {status ? <Badge variant={stateBadge(String(status))}>{String(status)}</Badge> : null}
      {name ? <span className="font-medium text-ink">{name}</span> : null}
      {id ? <span className="font-mono text-ink-muted">{safeSlice(id)}</span> : null}
      {createdAt ? <span className="ml-auto font-mono text-ink-muted">{safeDate(createdAt)}</span> : null}
    </div>
  )
}

function TrainingMeta({ data }: { data: unknown }) {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : null
  if (!d) return null
  const state = (d.state ?? d.status) as string | undefined
  const createdAt = d.createdAt as string | undefined
  const progressRaw =
    (d.progress as unknown) ??
    (d.percent as unknown) ??
    (d.progressPercent as unknown) ??
    (d.completion as unknown) ??
    (d.pct as unknown)
  let progress: number | null = null
  if (typeof progressRaw === 'number' && Number.isFinite(progressRaw)) {
    progress = progressRaw > 1 ? Math.min(100, progressRaw) : progressRaw * 100
  } else if (typeof progressRaw === 'string') {
    const n = Number(progressRaw.replace('%', ''))
    if (Number.isFinite(n)) progress = n > 1 ? Math.min(100, n) : n * 100
  }
  if (!state && progress == null && !createdAt) return null
  return (
    <div className="space-y-2 rounded-card border border-line bg-surface px-3 py-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {state ? <Badge variant={stateBadge(String(state))}>{String(state)}</Badge> : null}
        {progress != null ? (
          <span className="font-mono text-ink-muted">{progress.toFixed(progress >= 10 ? 0 : 1)}%</span>
        ) : null}
        {createdAt ? <span className="ml-auto font-mono text-ink-muted">{safeDate(createdAt)}</span> : null}
      </div>
      {progress != null ? (
        <div className="h-1.5 w-full overflow-hidden rounded-pill bg-surface-sunken">
          <div className="h-full bg-sage transition-all" style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
        </div>
      ) : null}
    </div>
  )
}

function deriveSummary(data: unknown): { summary: string | null; keys: string; displayData: unknown } {
  const displayData = unwrapShared(data)
  let summary: string | null = null
  if (Array.isArray(displayData)) summary = `${displayData.length} records`
  else if (displayData && typeof displayData === 'object') {
    const r = displayData as Record<string, unknown>
    const arrCandidates = ['usage', 'records', 'items', 'deployments', 'jobs', 'data', 'list'] as const
    let found: unknown[] | null = null
    for (const k of arrCandidates) {
      if (Array.isArray(r[k])) {
        found = r[k] as unknown[]
        break
      }
    }
    if (found) summary = `${found.length} records`
    else if (Array.isArray(r.data)) summary = `${(r.data as unknown[]).length} records`
    else summary = `${Object.keys(r).length} keys`
  }
  const keys =
    displayData && typeof displayData === 'object' ? Object.keys(displayData as object).slice(0, 4).join(', ') : ''
  return { summary, keys, displayData }
}

export function Observability() {
  const { activeOrgId } = useOrg()
  const [searchParams, setSearchParams] = useSearchParams()

  const defaultR = useMemo(() => defaultRange(), [])
  const committedFrom = searchParams.get('from') ?? defaultR.from
  const committedTo = searchParams.get('to') ?? defaultR.to
  const committedDeploymentId = searchParams.get('deploymentId') ?? ''
  const committedJobId = searchParams.get('jobId') ?? ''

  const [fromDraft, setFromDraft] = useState(committedFrom)
  const [toDraft, setToDraft] = useState(committedTo)
  const [deploymentDraft, setDeploymentDraft] = useState(committedDeploymentId)
  const [jobDraft, setJobDraft] = useState(committedJobId)

  useEffect(() => {
    setFromDraft(searchParams.get('from') ?? defaultR.from)
    setToDraft(searchParams.get('to') ?? defaultR.to)
    setDeploymentDraft(searchParams.get('deploymentId') ?? '')
    setJobDraft(searchParams.get('jobId') ?? '')
  }, [searchParams, defaultR.from, defaultR.to])

  const updateParams = (patch: Record<string, string | null | undefined>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '') next.delete(k)
      else next.set(k, v)
    }
    setSearchParams(next)
  }

  const handleUsageFetch = () => {
    if (fromDraft && toDraft && fromDraft > toDraft) return
    updateParams({ from: fromDraft, to: toDraft })
  }

  const usageRangeInvalid = Boolean(fromDraft && toDraft && fromDraft > toDraft)

  const handleDeploymentFetch = () => {
    const trimmed = deploymentDraft.trim()
    updateParams({ deploymentId: trimmed || null })
  }

  const handleTrainingFetch = () => {
    const trimmed = jobDraft.trim()
    updateParams({ jobId: trimmed || null })
  }

  const usage = useQuery({
    queryKey: ['observability-usage', activeOrgId, committedFrom, committedTo],
    queryFn: () =>
      apiFetch<unknown>('/observability/usage', {
        orgId: activeOrgId ?? undefined,
        params: {
          startDate: committedFrom ? new Date(committedFrom + 'T00:00:00Z').toISOString() : undefined,
          endDate: committedTo ? new Date(committedTo + 'T23:59:59.999Z').toISOString() : undefined,
        },
      }),
    enabled: !!activeOrgId,
  })

  const deployment = useQuery({
    queryKey: ['observability-deployment', activeOrgId, committedDeploymentId],
    queryFn: () =>
      apiFetch<unknown>(`/observability/deployments/${committedDeploymentId}`, {
        orgId: activeOrgId ?? undefined,
      }),
    enabled: !!activeOrgId && committedDeploymentId !== '',
  })

  const training = useQuery({
    queryKey: ['observability-training', activeOrgId, committedJobId],
    queryFn: () =>
      apiFetch<unknown>(`/observability/training/${committedJobId}`, {
        orgId: activeOrgId ?? undefined,
      }),
    enabled: !!activeOrgId && committedJobId !== '',
  })

  const recentDeployments = useQuery({
    queryKey: ['deployments-recent', activeOrgId],
    queryFn: async () => {
      try {
        return await apiFetch<unknown>('/deployments', {
          orgId: activeOrgId ?? undefined,
          params: { limit: 10 } as unknown as Record<string, string | number | undefined>,
        })
      } catch {
        return await apiFetch<unknown>('/deployments', { orgId: activeOrgId ?? undefined })
      }
    },
    enabled: !!activeOrgId,
  })

  const recentJobs = useQuery({
    queryKey: ['training-recent', activeOrgId],
    queryFn: async () => {
      try {
        return await apiFetch<unknown>('/training/jobs', {
          orgId: activeOrgId ?? undefined,
          params: { limit: 10 } as unknown as Record<string, string | number | undefined>,
        })
      } catch {
        try {
          return await apiFetch<unknown>('/training', { orgId: activeOrgId ?? undefined })
        } catch {
          return null
        }
      }
    },
    enabled: !!activeOrgId,
  })

  const deploymentOptions = extractDeployments(recentDeployments.data)
  const jobOptions = extractJobs(recentJobs.data)

  // status distribution aggregates
  const deploymentDist = useMemo(() => {
    const map: Record<string, number> = {}
    for (const d of deploymentOptions) {
      const k = String((d as Record<string, unknown>).state ?? (d as Record<string, unknown>).status ?? 'unknown')
      map[k] = (map[k] ?? 0) + 1
    }
    return Object.entries(map).map(([label, count]) => ({ label, count }))
  }, [deploymentOptions])

  const jobDist = useMemo(() => {
    const map: Record<string, number> = {}
    for (const j of jobOptions) {
      const k = String((j as Record<string, unknown>).state ?? (j as Record<string, unknown>).status ?? 'unknown')
      map[k] = (map[k] ?? 0) + 1
    }
    return Object.entries(map).map(([label, count]) => ({ label, count }))
  }, [jobOptions])

  const advancedGranted = getAdvancedGranted(usage.data)

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-balance font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-ink">
            观测 Observability
          </h1>
          <p className="mt-2 font-mono text-xs text-ink-muted">Tenant-isolated observability</p>
        </div>
        <Card className="border-dashed border-line-strong bg-surface-sunken shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-ink">No organization selected</p>
            <p className="mt-1 font-mono text-xs leading-5 text-ink-muted">
              Select an org to load tenant observability — every request is scoped by ?orgId (cross-org returns 404).
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Link
                to="/dashboard"
                className="inline-flex h-9 items-center justify-center rounded-card bg-clay px-4 text-sm font-medium text-white shadow-clay-glow transition-colors hover:bg-clay/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
              >
                Go to Dashboard
              </Link>
              <Link
                to="/deployments"
                className="inline-flex h-9 items-center justify-center rounded-card border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
              >
                View Deployments
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const renderUsageBody = () => {
    if (usage.isLoading) return <p className="text-sm text-ink-muted">Loading…</p>
    if (usage.isError)
      return (
        <div className="space-y-2">
          <div className="rounded-card border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {errorMessage(usage.error)}
          </div>
          <Button size="default" variant="outline" type="button" onClick={() => void usage.refetch()}>
            Retry
          </Button>
        </div>
      )
    if (isEmptyData(usage.data))
      return (
        <div className="rounded-card border border-dashed border-line-strong bg-surface-sunken p-6 text-center">
          <p className="text-sm text-ink-muted">No usage in this range</p>
          <p className="mt-1 font-mono text-xs text-ink-muted">Try a wider date range. Usage is aggregated by period.</p>
        </div>
      )
    const { summary, keys, displayData } = deriveSummary(usage.data)
    const isArray = Array.isArray(displayData)
    const kvs = !isArray ? (displayData as Record<string, unknown>) : null
    return (
      <div className="space-y-3">
        <SummaryBar summary={summary} keys={keys} />
        {!isArray && kvs ? <KeyValueGrid data={kvs} /> : null}
        {isArray && (displayData as unknown[]).length > 0 ? (
          <div className="overflow-hidden rounded-card border border-line">
            <div className="max-h-[28vh] overflow-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead className="sticky top-0 bg-surface-sunken text-ink-muted">
                  <tr>
                    {Object.keys((displayData as unknown[])[0] as object)
                      .slice(0, 4)
                      .map((h) => (
                        <th key={h} className="px-3 py-2 font-medium">
                          {h}
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(displayData as unknown[])
                    .slice(0, 10)
                    .map((row, idx) => (
                      <tr key={idx} className="bg-surface">
                        {Object.values(row as Record<string, unknown>)
                          .slice(0, 4)
                          .map((v, i) => (
                            <td key={i} className="max-w-[160px] truncate px-3 py-2 text-ink">
                              {String(v ?? '—').slice(0, 40)}
                            </td>
                          ))}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
        <JsonViewer data={usage.data} defaultCollapsed={true} maxHeight="320px" />
      </div>
    )
  }

  const renderDeploymentBody = () => {
    if (committedDeploymentId === '') {
      return (
        <div className="rounded-card border border-dashed border-line-strong bg-surface-sunken p-6 text-center">
          <p className="text-sm text-ink-muted">Enter deploymentId and click Fetch</p>
          <p className="mt-1 text-xs text-ink-muted">
            Find it on{' '}
            <Link to="/deployments" className="font-medium underline hover:text-ink">
              Deployments <span aria-hidden="true">→</span> copy ID
            </Link>
          </p>
        </div>
      )
    }
    if (deployment.isLoading) return <p className="text-sm text-ink-muted">Loading…</p>
    if (deployment.isError)
      return (
        <div className="space-y-2">
          <div className="rounded-card border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {errorMessage(deployment.error)}
          </div>
          <Button size="default" variant="outline" type="button" onClick={() => void deployment.refetch()}>
            Retry
          </Button>
        </div>
      )
    if (isEmptyData(deployment.data))
      return (
        <div className="rounded-card border border-dashed border-line-strong bg-surface-sunken p-6 text-center">
          <p className="text-sm text-ink-muted">No data for this deployment</p>
          <p className="mt-1 text-xs text-ink-muted">
            <Link to="/deployments" className="font-medium underline hover:text-ink">
              Check Deployments list
            </Link>
          </p>
        </div>
      )
    const { summary, keys, displayData } = deriveSummary(deployment.data)
    return (
      <div className="space-y-3">
        <SummaryBar summary={summary} keys={keys} />
        <DeploymentMeta data={displayData} />
        <KeyValueGrid data={displayData} />
        <JsonViewer data={deployment.data} defaultCollapsed={true} maxHeight="320px" />
      </div>
    )
  }

  const renderTrainingBody = () => {
    if (committedJobId === '') {
      return (
        <div className="rounded-card border border-dashed border-line-strong bg-surface-sunken p-6 text-center">
          <p className="text-sm text-ink-muted">Enter jobId and click Fetch</p>
          <p className="mt-1 text-xs text-ink-muted">
            Find it on{' '}
            <Link to="/training" className="font-medium underline hover:text-ink">
              Training <span aria-hidden="true">→</span> copy ID
            </Link>
          </p>
        </div>
      )
    }
    if (training.isLoading) return <p className="text-sm text-ink-muted">Loading…</p>
    if (training.isError)
      return (
        <div className="space-y-2">
          <div className="rounded-card border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {errorMessage(training.error)}
          </div>
          <Button size="default" variant="outline" type="button" onClick={() => void training.refetch()}>
            Retry
          </Button>
        </div>
      )
    if (isEmptyData(training.data))
      return (
        <div className="rounded-card border border-dashed border-line-strong bg-surface-sunken p-6 text-center">
          <p className="text-sm text-ink-muted">No data for this job</p>
          <p className="mt-1 text-xs text-ink-muted">
            <Link to="/training" className="font-medium underline hover:text-ink">
              Check Training list
            </Link>
          </p>
        </div>
      )
    const { summary, keys, displayData } = deriveSummary(training.data)
    return (
      <div className="space-y-3">
        <SummaryBar summary={summary} keys={keys} />
        <TrainingMeta data={displayData} />
        <KeyValueGrid data={displayData} />
        <JsonViewer data={training.data} defaultCollapsed={true} maxHeight="320px" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-balance font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-ink">
          观测 Observability
        </h1>
        <p className="mt-2 font-mono text-xs text-ink-muted">Tenant-isolated observability</p>
        <p className="mt-1 max-w-prose text-sm leading-6 text-ink-muted">
          Deployment status, training progress, and usage aggregation — all in one view.
        </p>
      </div>

      {/* Status distribution — content card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <PieChart className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            <CardTitle>Status distribution</CardTitle>
          </div>
          <CardDescription className="flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            <span>
              Recent deployments and training jobs by state · updates with live queries · — reference below
            </span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recentDeployments.isLoading || recentJobs.isLoading ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="h-[180px] rounded-card bg-surface-sunken motion-safe:animate-pulse" />
              <div className="h-[180px] rounded-card bg-surface-sunken motion-safe:animate-pulse" />
            </div>
          ) : deploymentDist.length === 0 && jobDist.length === 0 ? (
            <GroupedStatusDistribution deployments={[]} trainings={[]} />
          ) : (
            <GroupedStatusDistribution deployments={deploymentDist} trainings={jobDist} />
          )}
          <p className="mt-3 font-mono text-[11px] text-ink-muted">
            Showing {deploymentOptions.length} deployments and {jobOptions.length} jobs from recent queries. Status colors via
            shared state badge mapping.
          </p>
        </CardContent>
      </Card>

      {/* Usage — full-width, date-scoped */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>Usage</CardTitle>
            {advancedGranted !== undefined ? (
              <Badge variant={advancedGranted ? 'success' : 'warning'}>
                {advancedGranted ? 'Advanced access granted' : 'Advanced access limited'}
              </Badge>
            ) : null}
          </div>
          <CardDescription>
            Aggregated usage <span aria-hidden="true">·</span> date-scoped <span aria-hidden="true">·</span>{' '}
            <code className="font-mono text-xs">GET /observability/usage</code>
          </CardDescription>
          <div className="flex flex-wrap items-end gap-3 pt-1">
            <div className="space-y-1">
              <Label htmlFor="obs-from" className="text-xs font-medium">
                from
              </Label>
              <Input
                id="obs-from"
                type="date"
                value={fromDraft}
                onChange={(e) => setFromDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleUsageFetch()
                }}
                className="w-40 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="obs-to" className="text-xs font-medium">
                to
              </Label>
              <Input
                id="obs-to"
                type="date"
                value={toDraft}
                onChange={(e) => setToDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleUsageFetch()
                }}
                className="w-40 font-mono text-xs"
              />
            </div>
            <Button
              size="default"
              type="button"
              aria-label="Fetch usage for date range"
              disabled={usageRangeInvalid}
              onClick={handleUsageFetch}
              className="shrink-0"
            >
              Fetch
            </Button>
          </div>
          {usageRangeInvalid ? (
            <p className="font-mono text-xs text-red-600">Invalid range: “from” must be ≤ “to”.</p>
          ) : (
            <p className="font-mono text-xs text-ink-muted">Date range applies to Usage only.</p>
          )}
        </CardHeader>
        <CardContent>{renderUsageBody()}</CardContent>
      </Card>

      <p className="font-mono text-xs text-ink-muted">
        Usage is date-scoped <span aria-hidden="true">·</span> Deployment & Training are ID-scoped
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Diagnostics weight: dashed, no shadow */}
        <Card className="border-dashed border-line-strong bg-surface-sunken shadow-none">
          <CardHeader className="pb-3">
            <CardTitle>Deployment</CardTitle>
            <CardDescription>
              Query deployment status by ID · ID-scoped ·{' '}
              <code className="font-mono text-xs">GET /observability/deployments/:id</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {deploymentOptions.length > 0 ? (
              <div className="space-y-1">
                <Label htmlFor="obs-deployment-picker" className="text-xs font-medium">
                  Recent deployments
                </Label>
                <Select
                  id="obs-deployment-picker"
                  value={deploymentDraft}
                  onChange={(e) => {
                    const v = e.target.value
                    setDeploymentDraft(v)
                    if (v) {
                      const next = new URLSearchParams(searchParams)
                      next.set('deploymentId', v)
                      setSearchParams(next)
                    }
                  }}
                >
                  <option value="">Pick recent…</option>
                  {deploymentOptions.slice(0, 10).map((d) => (
                    <option key={d.id} value={d.id}>
                      {safeSlice(d.id)} · {d.name} · {d.state}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
            <div className="space-y-1">
              <Label htmlFor="obs-deploymentId" className="text-xs font-medium">
                Deployment ID
              </Label>
              <div className="flex gap-2">
                <Input
                  id="obs-deploymentId"
                  placeholder="deploymentId (or pick recent)"
                  value={deploymentDraft}
                  onChange={(e) => setDeploymentDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleDeploymentFetch()
                  }}
                  className="font-mono text-xs"
                  aria-label="Deployment ID"
                />
                <Button
                  size="default"
                  type="button"
                  aria-label="Fetch deployment observability"
                  disabled={!deploymentDraft.trim()}
                  onClick={handleDeploymentFetch}
                  className="shrink-0"
                >
                  Fetch
                </Button>
              </div>
            </div>
            {renderDeploymentBody()}
          </CardContent>
        </Card>

        <Card className="border-dashed border-line-strong bg-surface-sunken shadow-none">
          <CardHeader className="pb-3">
            <CardTitle>Training</CardTitle>
            <CardDescription>
              Query training progress by job · ID-scoped ·{' '}
              <code className="font-mono text-xs">GET /observability/training/:id</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {jobOptions.length > 0 ? (
              <div className="space-y-1">
                <Label htmlFor="obs-job-picker" className="text-xs font-medium">
                  Recent jobs
                </Label>
                <Select
                  id="obs-job-picker"
                  value={jobDraft}
                  onChange={(e) => {
                    const v = e.target.value
                    setJobDraft(v)
                    if (v) {
                      const next = new URLSearchParams(searchParams)
                      next.set('jobId', v)
                      setSearchParams(next)
                    }
                  }}
                >
                  <option value="">Pick recent…</option>
                  {jobOptions.slice(0, 10).map((j) => (
                    <option key={j.id} value={j.id}>
                      {safeSlice(j.id)} · {j.method ?? 'job'} · {j.state}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
            <div className="space-y-1">
              <Label htmlFor="obs-jobId" className="text-xs font-medium">
                Training job ID
              </Label>
              <div className="flex gap-2">
                <Input
                  id="obs-jobId"
                  placeholder="jobId (or pick recent)"
                  value={jobDraft}
                  onChange={(e) => setJobDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleTrainingFetch()
                  }}
                  className="font-mono text-xs"
                  aria-label="Training job ID"
                />
                <Button
                  size="default"
                  type="button"
                  aria-label="Fetch training observability"
                  disabled={!jobDraft.trim()}
                  onClick={handleTrainingFetch}
                  className="shrink-0"
                >
                  Fetch
                </Button>
              </div>
            </div>
            {renderTrainingBody()}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
