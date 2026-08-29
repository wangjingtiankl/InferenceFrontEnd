import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return `${error.code ?? `http.${error.status}`}: ${error.message}`
  if (error instanceof Error) return error.message
  return String(error)
}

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
          <CardTitle>No organization selected</CardTitle>
          <CardDescription>Create or select an organization to get started.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-6 text-[oklch(0.50_0.02_55)]">
          <p>Select an organization from the header to view your models and deployments. Each organization is fully isolated and secure.</p>
          <p className="text-xs text-[oklch(0.50_0.02_55)]">Use the organization switcher in the header to create or choose a workspace.</p>
          <Button variant="outline" size="sm" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            Choose organization in header
          </Button>
        </CardContent>
      </Card>
    )
  }

  const modelCount = (() => {
    const d: unknown = models.data
    if (!d || typeof d !== 'object') return null
    if ('models' in d) {
      const v: unknown = d.models
      if (Array.isArray(v)) return v.length
    }
    if ('data' in d) {
      const inner: unknown = d.data
      if (inner && typeof inner === 'object' && 'models' in inner) {
        const v: unknown = inner.models
        if (Array.isArray(v)) return v.length
      }
    }
    return null
  })()
  const deploymentCount = (() => {
    const d: unknown = deployments.data
    if (!d || typeof d !== 'object') return null
    if ('deployments' in d) {
      const v: unknown = d.deployments
      if (Array.isArray(v)) return v.length
    }
    if ('data' in d) {
      const inner: unknown = d.data
      if (inner && typeof inner === 'object' && 'deployments' in inner) {
        const v: unknown = inner.deployments
        if (Array.isArray(v)) return v.length
      }
    }
    return null
  })()

  const hasModels = modelCount !== null && modelCount > 0
  const hasDeployments = deploymentCount !== null && deploymentCount > 0
  const isModelsEmpty = modelCount === null || modelCount === 0

  let healthBadge: React.ReactNode
  if (ready.isLoading) {
    healthBadge = (
      <Badge variant="outline" aria-busy="true" className="animate-pulse">
        Checking…
      </Badge>
    )
  } else if (ready.isError) {
    healthBadge = (
      <Badge variant="danger" title={errorMessage(ready.error)}>
        API down
      </Badge>
    )
  } else if (ready.data?.status === 'ok') {
    healthBadge = <Badge variant="success">Operational</Badge>
  } else {
    healthBadge = <Badge variant="warning">{ready.data?.status ?? 'unknown'}</Badge>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.25rem)] font-bold leading-[1.1] tracking-[-0.02em] text-balance text-[oklch(0.21_0.015_55)]">
          总览 Dashboard
        </h1>
        {healthBadge}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className={isModelsEmpty ? '' : ''}>
          <CardHeader>
            <CardTitle>Models</CardTitle>
            <CardDescription>Registry — validating <span aria-hidden="true">→</span> available</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {models.isLoading ? (
              <Badge variant="outline" aria-busy="true" aria-label="Loading models" className="animate-pulse font-mono text-xs">
                Loading…
              </Badge>
            ) : models.isError ? (
              <div role="alert" className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                <p className="font-mono text-xs leading-5 break-words">{errorMessage(models.error)}</p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => void models.refetch()}>
                  Retry
                </Button>
              </div>
            ) : modelCount === null || modelCount === 0 ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="font-mono text-xs">
                    0
                  </Badge>
                  <span className="text-xs text-[oklch(0.50_0.02_55)]">No models yet — upload weights to begin</span>
                </div>
                <Link to="/models">
                  <Button variant="default" size="sm">
                    {modelCount === 0 ? 'Upload model' : 'Create model'}
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <Link to="/models" className="inline-flex" aria-label={`${modelCount} models`}>
                  <Badge variant={stateBadge('available')} className="font-mono text-xs">
                    {String(modelCount)}
                  </Badge>
                </Link>
                <div>
                  <Link to="/models">
                    <Button variant="outline" size="sm">
                      Manage
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Deployments</CardTitle>
            <CardDescription>Live endpoints — auto-scaling from zero</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {deployments.isLoading ? (
              <Badge variant="outline" aria-busy="true" aria-label="Loading deployments" className="animate-pulse font-mono text-xs">
                Loading…
              </Badge>
            ) : deployments.isError ? (
              <div role="alert" className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                <p className="font-mono text-xs leading-5 break-words">{errorMessage(deployments.error)}</p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => void deployments.refetch()}>
                  Retry
                </Button>
              </div>
            ) : deploymentCount === null || deploymentCount === 0 ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="font-mono text-xs">
                    0
                  </Badge>
                  <span className="text-xs text-[oklch(0.50_0.02_55)]">No deployments yet</span>
                </div>
                <Link to="/deployments">
                  <Button variant="outline" size="sm">
                    View
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <Link to="/deployments" className="inline-flex" aria-label={`${deploymentCount} deployments`}>
                  <Badge variant={stateBadge('ready')} className="font-mono text-xs">
                    {String(deploymentCount)}
                  </Badge>
                </Link>
                <div>
                  <Link to="/deployments">
                    <Button variant="outline" size="sm">
                      View
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={hasModels ? 'bg-[oklch(0.98_0.012_75)] border-transparent shadow-none' : ''}>
          <CardHeader>
            <CardTitle>Inference</CardTitle>
            <CardDescription>Secure API access for your deployments</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">gatewayFetch <span aria-hidden="true">·</span> Bearer sk-* <span aria-hidden="true">·</span> /v1/* <span aria-hidden="true">·</span> SSE streaming</p>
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
          <CardDescription>Get from model to live inference in minutes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-6 text-[oklch(0.21_0.015_55)]">
          <ol className="list-decimal space-y-3 pl-6 text-sm">
            <li className={hasModels ? 'opacity-60' : ''}>
              <Link to="/models" className="text-[oklch(0.21_0.015_55)] hover:underline underline-offset-4">
                {hasModels ? '✓ ' : ''}
                Upload your model weights — automatic format detection
              </Link>
              <div className="font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">POST /artifacts/blobs/init-upload</div>
            </li>
            <li>
              <Link to="/models" className="text-[oklch(0.21_0.015_55)] hover:underline underline-offset-4">
                Create model version — validating <span aria-hidden="true">→</span> available
              </Link>
              <div className="font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">state: validating <span aria-hidden="true">→</span> available</div>
            </li>
            <li className={hasDeployments ? 'opacity-60' : ''}>
              <Link to="/deployments" className="text-[oklch(0.21_0.015_55)] hover:underline underline-offset-4">
                {hasDeployments ? '✓ ' : ''}
                Plan sizing and deploy — automatic scaling
              </Link>
              <div className="font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">?orgId=</div>
            </li>
            <li>
              <Link to="/playground" className="text-[oklch(0.21_0.015_55)] hover:underline underline-offset-4">
                Test with Playground — SSE streaming
              </Link>
              <div className="font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">gatewayFetch Bearer sk-* /v1/*</div>
            </li>
            <li>
              <Link to="/training" className="text-[oklch(0.21_0.015_55)] hover:underline underline-offset-4">
                Train and optimize with datasets
              </Link>
              <div className="font-mono text-xs leading-5 text-[oklch(0.50_0.02_55)]">
                <Link to="/datasets" className="hover:underline underline-offset-4">
                  /datasets
                </Link>
                {<span aria-hidden="true"> · </span>}
                <Link to="/training" className="hover:underline underline-offset-4">
                  /training
                </Link>
              </div>
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  )
}
