import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { apiFetch } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export function Dashboard() {
  const { activeOrgId } = useOrg()
  // Share queryKey with HealthProbe to avoid duplicated /ready polling (single cache entry, single network cadence)
  const ready = useQuery({
    queryKey: ['health-probe'],
    queryFn: () => apiFetch<{ status: string }>('/ready'),
    refetchInterval: 30000,
    retry: 1,
    refetchOnWindowFocus: false,
  })
  const models = useQuery({
    queryKey: ['models', activeOrgId],
    queryFn: () => apiFetch<{ models: unknown[] }>('/models', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    retry: 1,
    refetchOnWindowFocus: false,
  })
  const deployments = useQuery({
    queryKey: ['deployments', activeOrgId],
    queryFn: () => apiFetch<{ deployments: unknown[] }>('/deployments', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  if (!activeOrgId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No active org</CardTitle>
          <CardDescription>
            Create or select an org from the header to begin. Frontend owns{' '}
            <code className="font-mono text-xs">activeOrgId</code> in localStorage; every org-scoped call
            appends <code className="font-mono text-xs">?orgId=</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm leading-6 text-[oklch(0.50_0.02_55)]">
          Steps: 1) Auth → 2) Upload/model/version → 3) Sizing→Deployment→
          <code className="font-mono text-xs">ready</code> → 4) Playground SSE → 5) Training. See{' '}
          <code className="font-mono text-xs">frontend-contract.md §7</code>.
        </CardContent>
      </Card>
    )
  }

  const modelCount = (() => {
    const d = models.data as unknown as { models?: unknown[]; data?: { models?: unknown[] }; success?: boolean }
    if (d && Array.isArray(d.models)) return d.models.length
    if (d && d.data && Array.isArray(d.data.models)) return d.data.models.length
    const inner = (d as { data?: unknown })?.data as { models?: unknown[] } | undefined
    if (inner && Array.isArray(inner.models)) return inner.models.length
    return null
  })()
  const deploymentCount = (() => {
    const d = deployments.data as unknown as { deployments?: unknown[]; data?: { deployments?: unknown[] } }
    if (d && Array.isArray(d.deployments)) return d.deployments.length
    if (d && d.data && Array.isArray(d.data.deployments)) return d.data.deployments.length
    const inner = (d as { data?: unknown })?.data as { deployments?: unknown[] } | undefined
    if (inner && Array.isArray(inner.deployments)) return inner.deployments.length
    return null
  })()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-[1.1] tracking-[-0.02em] text-balance text-[oklch(0.21_0.015_55)]">
          总览 Dashboard
        </h1>
        <Badge variant={ready.data?.status === 'ok' ? 'success' : 'warning'}>
          {ready.data?.status ?? ready.status}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Models</CardTitle>
            <CardDescription className="font-mono text-xs">
              {/* stateBadge maps counts to archival tokens: available → success emerald, else secondary */}
              <span className="inline-flex items-center gap-2">
                <Badge
                  variant={
                    modelCount !== null && modelCount > 0 ? stateBadge('available') : 'secondary'
                  }
                  className="font-mono text-[11px]"
                >
                  {modelCount !== null ? String(modelCount) : '—'}
                </Badge>
                <span className="text-[oklch(0.50_0.02_55)]">
                  {modelCount !== null ? `${modelCount} models` : '—'}
                </span>
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/models">
              <Button variant="outline" size="sm">
                Manage
              </Button>
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Deployments</CardTitle>
            <CardDescription className="font-mono text-xs">
              <span className="inline-flex items-center gap-2">
                <Badge
                  variant={
                    deploymentCount !== null && deploymentCount > 0
                      ? stateBadge('ready')
                      : 'secondary'
                  }
                  className="font-mono text-[11px]"
                >
                  {deploymentCount !== null ? String(deploymentCount) : '—'}
                </Badge>
                <span className="text-[oklch(0.50_0.02_55)]">
                  {deploymentCount !== null ? `${deploymentCount} deployments` : '—'}
                </span>
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/deployments">
              <Button variant="outline" size="sm">
                View
              </Button>
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Gateway</CardTitle>
            <CardDescription>
              Bearer <code className="font-mono text-xs">sk-…</code> for{' '}
              <code className="font-mono text-xs">POST /v1/*</code>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/playground">
              <Button variant="outline" size="sm">
                Open Playground
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Quick start</CardTitle>
          <CardDescription>
            Derived from <code className="font-mono text-xs">frontend-quickstart.md</code> build order.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-6 text-[oklch(0.21_0.015_55)]">
          <ol className="list-decimal space-y-1 pl-6 text-sm">
            <li>
              Upload weights:{' '}
              <code className="font-mono text-xs">
                POST /artifacts/blobs/init-upload → PUT → POST /artifacts/blobs/complete
              </code>{' '}
              (content-addressed <code className="font-mono text-xs">blobs/{'{'}sha256{'}'}</code>)
            </li>
            <li>
              Create model + version (<code className="font-mono text-xs">manifestUri</code>), poll{' '}
              <code className="font-mono text-xs">validating→available</code> (detection 5-level
              fallback)
            </li>
            <li>
              <code className="font-mono text-xs">POST /sizing/plan</code> →{' '}
              <code className="font-mono text-xs">POST /deployments</code> → poll{' '}
              <code className="font-mono text-xs">creating→provisioning→loading→ready</code>
            </li>
            <li>
              <code className="font-mono text-xs">
                POST /v1/chat/completions {'{'}model: deploymentName{'}'}
              </code>{' '}
              — handle <code className="font-mono text-xs">503 Retry-After</code> cold-start +{' '}
              <code className="font-mono text-xs">429</code> rate-limit, SSE stream
            </li>
            <li>
              Datasets → <code className="font-mono text-xs">POST /training/jobs</code> → poll 10-state,{' '}
              <code className="font-mono text-xs">cancel/resume</code>
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  )
}
