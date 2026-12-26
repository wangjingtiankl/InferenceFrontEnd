import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { fetchServerlessEstimate, createServerlessDeployment, type ServerlessEstimate } from '@/lib/resources/sizing'
import { fetchDeployment, startDeployment, deploymentsKeys, fetchMeteredEligibility } from '@/lib/resources/deployments'
import { explainError } from '@/lib/error-taxonomy'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { DedicatedPublicSummaryCard } from '@/components/DedicatedBadgeCard'
import type { ModelVersion } from '@/types/api'
import { isDeploymentPollable } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'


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

  const estimateM = useOrgMutation(
    async (orgId) => {
      if (!selected?.detectionResult) throw new Error(t('serverless.error.noDetection'))
      return fetchServerlessEstimate(orgId, {
        detection: selected.detectionResult,
        slo: { ttftSensitive, concurrency: 1 },
        versionId: selected.id,
      })
    },
    {
      onSuccess: (est) => {
        setEstimate(est)
        setActionErr(null)
      },
      onError: (e) => setActionErr(formatApiError(e, t('serverless.error.estimateFailed'))),
    },
  )

  const deployM = useOrgMutation(
    async (orgId) => {
      if (!selected) throw new Error(t('serverless.error.noVersion'))
      const r = await createServerlessDeployment(orgId, {
        modelId,
        versionId: selected.id,
        slo: { ttftSensitive, concurrency: 1 },
      })
      setEstimate({
        estimatedTps: r.estimatedTps,
        ttftTier: r.ttftTier,
        tokenPriceCnyPerMTokens: r.tokenPriceCnyPerMTokens,
        status: r.status,
        warnings: r.warnings ?? [],
        ...(r.dedicated ? { dedicated: r.dedicated } : {}),
      })
      if (r.deploymentId && r.deploymentId !== 'pending') {
        await startDeployment(orgId, r.deploymentId)
        return r.deploymentId
      }
      return null
    },
    {
      onSuccess: (id) => {
        setActionErr(null)
        if (id) {
          setDeploymentId(id)
          void qc.invalidateQueries({ queryKey: deploymentsKeys.all(orgId) })
          toast({ variant: 'success', title: t('serverless.toast.deployedTitle'), description: t('serverless.toast.deployedDesc', { id: id.slice(0, 8) }) })
        }
      },
      onError: (e) => setActionErr(explainError(e, { scope: 'deployments', fallback: t('serverless.error.deployFailed'), t }).message),
    },
  )

  const deployedQ = useOrgQuery(
    deploymentsKeys.serverlessPanel(deploymentId),
    (orgId) => fetchDeployment(orgId, deploymentId ?? ''),
    {
      enabled: !!deploymentId,
      pollWhile: (data) => {
        const s = data?.state
        return s ? isDeploymentPollable(s) : false
      },
      pollMs: DEPLOYMENT_POLL_MS,
    },
  )

  const meteredAllowedQ = useOrgQuery(deploymentsKeys.meteredEligibility, (orgId) => fetchMeteredEligibility(orgId))
  const meteredAllowed = meteredAllowedQ.data ?? false

  const busy = estimateM.isPending || deployM.isPending
  const working = busy

  if (meteredAllowedQ.isLoading) return null

  if (!meteredAllowed) {
    const ctaVersionId = available[0]?.id
    const ctaHref = `/deployments?modelId=${encodeURIComponent(modelId)}${ctaVersionId ? `&versionId=${encodeURIComponent(ctaVersionId)}` : ''}`
    return (
      <TerminalCard
        title={t('serverless.dedicatedTitle')}
        subtitle={t('serverless.dedicatedDesc')}
        className="rounded-none border-0 shadow-none"
      >
        <Link
          to={ctaHref}
          className="inline-flex h-8 items-center rounded-full bg-enterprise-indigo px-3.5 text-xs font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          {t('serverless.dedicatedCta')} <span aria-hidden="true" className="ml-1">→</span>
        </Link>
      </TerminalCard>
    )
  }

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
            <Label htmlFor="serverless-version" className="text-xs tabular-nums">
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
              className="w-full rounded-none border border-enterprise-border bg-enterprise-bg px-2 py-2 font-mono text-xs [font-size:1rem] tabular-nums text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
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
            <Label htmlFor="serverless-ttft" className="text-xs tabular-nums">
              {t('serverless.sloLabel')}
            </Label>
            <label htmlFor="serverless-ttft" className="flex min-h-8 cursor-pointer items-center gap-2 text-xs tabular-nums text-enterprise-text">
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
            className="rounded-full text-xs"
          >
            {t('serverless.estimate')}
          </Button>
          <Button
            size="sm"
            loading={deployM.isPending}
            disabled={!versionId || working || estimate?.status === 'undeployable'}
            onClick={() => deployM.mutate()}
            className="rounded-full text-xs"
          >
            {t('serverless.deploy')} <span aria-hidden="true" className="ml-1">→</span>
          </Button>
        </div>

        <div aria-live="polite" className="space-y-2">
          {actionErr && (
            <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-2 text-xs tabular-nums text-enterprise-text" role="alert">
              {actionErr}
            </div>
          )}
          {estimate && (
            <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-3">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs tabular-nums md:grid-cols-4">
                <div>
                  <div className="text-enterprise-muted">{t('serverless.fields.price')}</div>
                  <div className="font-mono font-semibold text-enterprise-indigo">
                    {estimate.tokenPriceCnyPerMTokens != null
                      ? `¥${estimate.tokenPriceCnyPerMTokens} ${t('serverless.fields.priceUnit')}`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-enterprise-muted">{t('serverless.fields.tps')}</div>
                  <div className="font-mono text-enterprise-text">{estimate.estimatedTps}</div>
                </div>
                <div>
                  <div className="text-enterprise-muted">{t('serverless.fields.tier')}</div>
                  <div className="font-mono text-enterprise-text">{estimate.ttftTier}</div>
                </div>
                <div>
                  <div className="text-enterprise-muted">{t('serverless.fields.status')}</div>
                  <div>
                    <Badge variant={stateBadge(estimate.status)} className="font-mono text-xs tabular-nums">
                      {humanStateLabel(estimate.status, { t, domain: 'serverless' }).label}
                    </Badge>
                  </div>
                </div>
              </div>
              {estimate.warnings.length > 0 && (
                <ul className="mt-2 space-y-0.5 border-t border-enterprise-border pt-2 text-xs tabular-nums text-enterprise-muted">
                  {estimate.warnings.map((w) => (
                    <li key={w}>⚠ {w}</li>
                  ))}
                </ul>
              )}
              <DedicatedPublicSummaryCard dedicated={estimate.dedicated} className="mt-2.5" />
            </div>
          )}
          {deployedQ.data && (
            <div className="flex flex-wrap items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface p-2">
              <Badge variant={stateBadge(deployedQ.data.state)} className="font-mono text-xs tabular-nums">
                {humanStateLabel(deployedQ.data.state, { t, domain: 'deployment' }).label}
              </Badge>
              <span className="font-mono text-xs tabular-nums text-enterprise-muted">{deployedQ.data.name}</span>
              {deployedQ.data.endpointUrl && (
                <span className="text-xs tabular-nums text-enterprise-success">{t('serverless.endpointReady')}</span>
              )}
              <Link
                to={`/deployments/${deployedQ.data.id}`}
                className="ml-auto text-xs tabular-nums text-enterprise-indigo underline underline-offset-4"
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
