import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { toDateInput } from '@/lib/utils'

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

function ObservabilityBlock({
  label,
  endpoint,
  query,
}: {
  label: string
  endpoint: string
  query: { data: unknown; isLoading: boolean; isError: boolean; error: unknown }
}) {
  const { data, isLoading, isError, error } = query

  let body: React.ReactNode
  if (isLoading) {
    body = <p className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</p>
  } else if (isError) {
    const msg = error instanceof Error ? error.message : 'Failed to load'
    body = <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">{msg}</div>
  } else if (isEmptyData(data)) {
    body = (
      <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center">
        <p className="text-sm text-[oklch(0.50_0.02_55)]">No data yet</p>
        <p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">tenant reads will appear here once traffic is recorded</p>
      </div>
    )
  } else {
    const summary =
      Array.isArray(data)
        ? `${(data as unknown[]).length} records`
        : Array.isArray((data as Record<string, unknown>)?.data)
          ? `${((data as Record<string, unknown>).data as unknown[]).length} records`
          : typeof data === 'object' && data !== null
            ? `${Object.keys(data as object).length} keys`
            : null
    const keys = data && typeof data === 'object' ? Object.keys(data as object).slice(0, 4).join(', ') : ''
    body = (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[oklch(0.92_0.01_75)] bg-[oklch(0.98_0.012_75)] px-3 py-2 font-mono text-xs text-[oklch(0.21_0.015_55)]">
          <span className="font-semibold">{summary ?? '—'}</span>
          {keys ? <span className="text-[oklch(0.50_0.02_55)]">· {keys}</span> : null}
          <span className="ml-auto text-[oklch(0.50_0.02_55)]">tenant read</span>
        </div>
        <details>
          <summary className="cursor-pointer font-mono text-xs text-[oklch(0.50_0.02_55)]">Raw JSON</summary>
          <pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 font-mono text-xs leading-5 text-zinc-100">
            {JSON.stringify(data, null, 2)}
          </pre>
        </details>
      </div>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <Label className="font-serif text-sm font-bold tracking-tight text-[oklch(0.21_0.015_55)]">{label}</Label>
        <CardDescription>
          <code className="font-mono text-xs">GET {endpoint}?orgId=</code>
        </CardDescription>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  )
}

export function Observability() {
  const { activeOrgId } = useOrg()

  const [from, setFrom] = useState(() => toDateInput(new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()))
  const [to, setTo] = useState(() => toDateInput(new Date().toISOString()))
  const [range, setRange] = useState(() => ({
    from: toDateInput(new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()),
    to: toDateInput(new Date().toISOString()),
  }))

  const [deploymentIdInput, setDeploymentIdInput] = useState('')
  const [deploymentId, setDeploymentId] = useState('')
  const [jobIdInput, setJobIdInput] = useState('')
  const [jobId, setJobId] = useState('')

  const usage = useQuery({
    queryKey: ['observability-usage', activeOrgId, range.from, range.to],
    queryFn: () =>
      apiFetch<unknown>('/observability/usage', {
        orgId: activeOrgId ?? undefined,
        params: {
          startDate: range.from ? new Date(range.from + 'T00:00:00Z').toISOString() : undefined,
          endDate: range.to ? new Date(range.to + 'T23:59:59.999Z').toISOString() : undefined,
        },
      }),
    enabled: !!activeOrgId,
  })

  const deployment = useQuery({
    queryKey: ['observability-deployment', activeOrgId, deploymentId],
    queryFn: () => apiFetch<unknown>(`/observability/deployments/${deploymentId}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && deploymentId !== '',
  })

  const training = useQuery({
    queryKey: ['observability-training', activeOrgId, jobId],
    queryFn: () => apiFetch<unknown>(`/observability/training/${jobId}`, { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId && jobId !== '',
  })

  const advancedAccessGranted =
    usage.data && typeof usage.data === 'object' ? (usage.data as Record<string, unknown>).advancedAccess : undefined
  const advancedGrantedValue =
    advancedAccessGranted && typeof advancedAccessGranted === 'object'
      ? (advancedAccessGranted as Record<string, unknown>).granted
      : undefined

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
            观测 Observability
          </h1>
          <p className="mt-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">tenant reads — Postgres, not OTel direct · scoped by ?orgId=</p>
        </div>
        <Card className="border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] shadow-none">
          <CardContent className="p-8 text-center">
            <p className="font-serif text-sm font-medium text-[oklch(0.21_0.015_55)]">No organization selected</p>
            <p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">
              Select an org to load tenant observability — every request is scoped by ?orgId=
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const handleFetch = () => setRange({ from, to })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-none tracking-[-0.02em] text-[oklch(0.21_0.015_55)] text-balance">
          观测 Observability
        </h1>
        <p className="mt-2 font-mono text-xs text-[oklch(0.50_0.02_55)]">
          tenant reads — Postgres tenant schema, not OTel direct · all queries scoped by ?orgId=
        </p>
        <p className="mt-1 max-w-prose text-sm leading-6 text-[oklch(0.50_0.02_55)]">
          Three tenant-scoped reads: deployment status, training progress, cost usage aggregation
        </p>
        <p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">
          <code>GET /observability/usage?orgId=&startDate=&endDate=</code> ·{' '}
          <code>GET /observability/deployments/:deploymentId?orgId=</code> ·{' '}
          <code>GET /observability/training/:jobId?orgId=</code>
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="obs-from" className="text-xs font-medium">
            from
          </Label>
          <Input
            id="obs-from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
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
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-40 font-mono text-xs"
          />
        </div>
        <Button size="lg" onClick={handleFetch} className="h-9">
          Fetch
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="space-y-2">
          <ObservabilityBlock label="Usage" endpoint="/observability/usage" query={usage} />
          {advancedGrantedValue !== undefined ? (
            <p className="font-mono text-xs text-[oklch(0.50_0.02_55)]">
              advancedAccess.granted: <span className="font-bold">{String(advancedGrantedValue)}</span>
            </p>
          ) : null}
        </div>

        <Card>
          <CardHeader className="pb-3">
            <Label className="font-serif text-sm font-bold tracking-tight text-[oklch(0.21_0.015_55)]">Deployment</Label>
            <CardDescription>
              <code className="font-mono text-xs">GET /observability/deployments/:deploymentId?orgId=</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="deploymentId"
                value={deploymentIdInput}
                onChange={(e) => setDeploymentIdInput(e.target.value)}
                className="font-mono text-xs"
              />
              <Button size="lg" className="h-9 shrink-0" onClick={() => setDeploymentId(deploymentIdInput.trim())}>
                Fetch
              </Button>
            </div>
            {deploymentId === '' ? (
              <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center">
                <p className="text-sm text-[oklch(0.50_0.02_55)]">Enter deploymentId and click Fetch</p>
                <p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">tenant read via ObservabilityBlock</p>
              </div>
            ) : (
              <div className="space-y-2">
                {deployment.isLoading ? (
                  <p className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</p>
                ) : deployment.isError ? (
                  <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                    {deployment.error instanceof Error ? deployment.error.message : 'Failed to load'}
                  </div>
                ) : isEmptyData(deployment.data) ? (
                  <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center">
                    <p className="text-sm text-[oklch(0.50_0.02_55)]">No data yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <details>
                      <summary className="cursor-pointer font-mono text-xs text-[oklch(0.50_0.02_55)]">Raw JSON</summary>
                      <pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 font-mono text-xs leading-5 text-zinc-100">
                        {JSON.stringify(deployment.data, null, 2)}
                      </pre>
                    </details>
                    <p className="font-mono text-xs text-[oklch(0.50_0.02_55)]">
                      <code>GET /observability/deployments/{deploymentId}?orgId=</code>
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <Label className="font-serif text-sm font-bold tracking-tight text-[oklch(0.21_0.015_55)]">Training</Label>
            <CardDescription>
              <code className="font-mono text-xs">GET /observability/training/:jobId?orgId=</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="jobId"
                value={jobIdInput}
                onChange={(e) => setJobIdInput(e.target.value)}
                className="font-mono text-xs"
              />
              <Button size="lg" className="h-9 shrink-0" onClick={() => setJobId(jobIdInput.trim())}>
                Fetch
              </Button>
            </div>
            {jobId === '' ? (
              <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center">
                <p className="text-sm text-[oklch(0.50_0.02_55)]">Enter jobId and click Fetch</p>
                <p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]">tenant read via ObservabilityBlock</p>
              </div>
            ) : (
              <div className="space-y-2">
                {training.isLoading ? (
                  <p className="text-sm text-[oklch(0.50_0.02_55)]">Loading…</p>
                ) : training.isError ? (
                  <div className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                    {training.error instanceof Error ? training.error.message : 'Failed to load'}
                  </div>
                ) : isEmptyData(training.data) ? (
                  <div className="rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center">
                    <p className="text-sm text-[oklch(0.50_0.02_55)]">No data yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <details>
                      <summary className="cursor-pointer font-mono text-xs text-[oklch(0.50_0.02_55)]">Raw JSON</summary>
                      <pre className="mt-2 overflow-auto rounded bg-zinc-900 p-3 font-mono text-xs leading-5 text-zinc-100">
                        {JSON.stringify(training.data, null, 2)}
                      </pre>
                    </details>
                    <p className="font-mono text-xs text-[oklch(0.50_0.02_55)]">
                      <code>GET /observability/training/{jobId}?orgId=</code>
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
