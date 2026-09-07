import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { apiFetch, ApiError } from '@/lib/api'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import type { Deployment, ModelVersion } from '@/types/api'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

/**
 * Serverless estimate + one-click deploy (POST /sizing/serverless-estimate →
 * POST /deployments/serverless → PATCH {action:'start'} → poll), wired to the
 * real backend's four-field user view (no gpuType crosses the wire —
 * deployment-lifecycle module.ts, frontend-contract §7.2).
 */
export type ServerlessEstimate = {
  estimatedTps: number
  ttftTier: 'standard' | 'low-latency'
  tokenPriceCnyPerMTokens: number
  status: 'ready' | 'queuing' | 'needs_attention' | 'undeployable'
  warnings: string[]
}

type ServerlessDeployResponse = ServerlessEstimate & { deploymentId: string }

const SERVERLESS_POLLING_STATES: Record<string, true> = {
  creating: true,
  provisioning: true,
  loading: true,
  cold_starting: true,
  scaling_down: true,
}

export function ServerlessEstimatePanel({
  orgId,
  modelId,
  versions,
}: {
  orgId: string
  modelId: string
  versions: ModelVersion[]
}) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { toast } = useToast()

  // Only detected+available versions are estimable — the endpoint requires the
  // cached DetectionResult and 422s otherwise (mapped into status undeployable).
  const available = useMemo(
    () => versions.filter((v) => v.lifecycleState === 'available' && v.detectionResult),
    [versions],
  )
  const [versionId, setVersionId] = useState('')
  const [ttftSensitive, setTtftSensitive] = useState(false)
  const [estimate, setEstimate] = useState<ServerlessEstimate | null>(null)
  const [deploymentId, setDeploymentId] = useState<string | null>(null)
  const [actionErr, setActionErr] = useState<string | null>(null)

  const selected = available.find((v) => v.id === versionId) ?? null

  const estimateM = useMutation({
    mutationFn: async (): Promise<ServerlessEstimate> => {
      if (!selected?.detectionResult) throw new Error(t('serverless.error.noDetection'))
      const r = await apiFetch<{ estimate: ServerlessEstimate }>('/sizing/serverless-estimate', {
        method: 'POST',
        orgId,
        body: JSON.stringify({
          detection: selected.detectionResult,
          slo: { ttftSensitive, concurrency: 1 },
        }),
      })
      return r.estimate
    },
    onSuccess: (est) => {
      setEstimate(est)
      setActionErr(null)
    },
    onError: (e) => setActionErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : t('serverless.error.estimateFailed')),
  })

  const deployM = useMutation({
    mutationFn: async (): Promise<string | null> => {
      if (!selected) throw new Error(t('serverless.error.noVersion'))
      const r = await apiFetch<ServerlessDeployResponse>('/deployments/serverless', {
        method: 'POST',
        orgId,
        body: JSON.stringify({
          modelId,
          versionId: selected.id,
          slo: { ttftSensitive, concurrency: 1 },
        }),
      })
      setEstimate({
        estimatedTps: r.estimatedTps,
        ttftTier: r.ttftTier,
        tokenPriceCnyPerMTokens: r.tokenPriceCnyPerMTokens,
        status: r.status,
        warnings: r.warnings ?? [],
      })
      // deploymentId 'pending' = no row was created (sold out / undeployable).
      if (r.deploymentId && r.deploymentId !== 'pending') {
        // Bring-up is explicit on the control plane: PATCH {action:'start'}.
        await apiFetch(`/deployments/${r.deploymentId}`, {
          method: 'PATCH',
          orgId,
          body: JSON.stringify({ action: 'start' }),
        })
        return r.deploymentId
      }
      return null
    },
    onSuccess: (id) => {
      setActionErr(null)
      if (id) {
        setDeploymentId(id)
        void qc.invalidateQueries({ queryKey: ['deployments', orgId] })
        toast({ variant: 'success', title: t('serverless.toast.deployedTitle'), description: t('serverless.toast.deployedDesc', { id: id.slice(0, 8) }) })
      }
    },
    onError: (e) => setActionErr(e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : t('serverless.error.deployFailed')),
  })

  // Poll the deployment created by the panel until it settles (ready/idle/…).
  const deployedQ = useQuery({
    queryKey: ['serverless-deployment', orgId, deploymentId],
    queryFn: (): Promise<Deployment> =>
      apiFetch<Deployment>(`/deployments/${deploymentId}`, { orgId }),
    enabled: !!deploymentId,
    refetchInterval: (q) => {
      const s = q.state.data?.state
      return s && SERVERLESS_POLLING_STATES[s] ? DEPLOYMENT_POLL_MS : false
    },
  })

  const busy = estimateM.isPending || deployM.isPending
  const working = busy

  if (available.length === 0) return null

  return (
    <TerminalCard
      title={t('serverless.title')}
      subtitle={t('serverless.subtitle')}
      className="rounded-none border-0 shadow-none"
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="serverless-version" className="font-mono text-xs tabular-nums">
              {t('serverless.versionLabel')}
            </Label>
            <select
              id="serverless-version"
              value={versionId}
              onChange={(e) => {
                setVersionId(e.target.value)
                setEstimate(null)
                setActionErr(null)
              }}
              className="w-full rounded-none border border-enterprise-border bg-enterprise-bg px-2 py-2 font-mono text-xs tabular-nums text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <option value="">{t('serverless.versionPlaceholder')}</option>
              {available.map((v) => (
                <option key={v.id} value={v.id}>
                  #{v.versionNumber ?? '—'}
                  {v.tag ? ` · ${v.tag}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="serverless-ttft" className="font-mono text-xs tabular-nums">
              {t('serverless.sloLabel')}
            </Label>
            <label htmlFor="serverless-ttft" className="flex min-h-8 cursor-pointer items-center gap-2 font-mono text-xs tabular-nums text-enterprise-text">
              <input
                id="serverless-ttft"
                type="checkbox"
                checked={ttftSensitive}
                onChange={(e) => {
                  setTtftSensitive(e.target.checked)
                  setEstimate(null)
                }}
                className="h-3.5 w-3.5 rounded-none border-enterprise-border accent-enterprise-indigo"
              />
              {t('serverless.sloTtft')}
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            loading={estimateM.isPending}
            disabled={!versionId || working}
            onClick={() => estimateM.mutate()}
            className="rounded-full font-mono text-xs"
          >
            {t('serverless.estimate')}
          </Button>
          <Button
            size="sm"
            loading={deployM.isPending}
            disabled={!versionId || working || estimate?.status === 'undeployable'}
            onClick={() => deployM.mutate()}
            className="rounded-full font-mono text-xs"
          >
            {t('serverless.deploy')} <span aria-hidden="true" className="ml-1">→</span>
          </Button>
        </div>

        <div aria-live="polite" className="space-y-2">
          {actionErr && (
            <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-2 font-mono text-xs tabular-nums text-enterprise-text" role="alert">
              {actionErr}
            </div>
          )}
          {estimate && (
            <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-3">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 font-mono text-xs tabular-nums md:grid-cols-4">
                <div>
                  <div className="text-enterprise-muted">{t('serverless.fields.tps')}</div>
                  <div className="text-enterprise-text">{estimate.estimatedTps}</div>
                </div>
                <div>
                  <div className="text-enterprise-muted">{t('serverless.fields.tier')}</div>
                  <div className="text-enterprise-text">{estimate.ttftTier}</div>
                </div>
                <div>
                  <div className="text-enterprise-muted">{t('serverless.fields.price')}</div>
                  <div className="text-enterprise-text">¥{estimate.tokenPriceCnyPerMTokens}/MTok</div>
                </div>
                <div>
                  <div className="text-enterprise-muted">{t('serverless.fields.status')}</div>
                  <div>
                    <Badge variant={stateBadge(estimate.status) as never} className="font-mono text-xs tabular-nums">
                      {humanStateLabel(estimate.status, { t, domain: 'deployment' }).label}
                    </Badge>
                  </div>
                </div>
              </div>
              {estimate.warnings.length > 0 && (
                <ul className="mt-2 space-y-0.5 border-t border-enterprise-border pt-2 font-mono text-xs tabular-nums text-enterprise-muted">
                  {estimate.warnings.map((w) => (
                    <li key={w}>⚠ {w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {deployedQ.data && (
            <div className="flex flex-wrap items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface p-2">
              <Badge variant={stateBadge(deployedQ.data.state) as never} className="font-mono text-xs tabular-nums">
                {humanStateLabel(deployedQ.data.state, { t, domain: 'deployment' }).label}
              </Badge>
              <span className="font-mono text-xs tabular-nums text-enterprise-muted">{deployedQ.data.name}</span>
              {deployedQ.data.endpointUrl && (
                <span className="font-mono text-xs tabular-nums text-enterprise-success">{t('serverless.endpointReady')}</span>
              )}
              <Link
                to={`/deployments/${deployedQ.data.id}${orgId ? `?orgId=${orgId}` : ''}`}
                className="ml-auto font-mono text-xs tabular-nums text-enterprise-indigo underline underline-offset-4"
              >
                {t('serverless.openDetail')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </TerminalCard>
  )
}
