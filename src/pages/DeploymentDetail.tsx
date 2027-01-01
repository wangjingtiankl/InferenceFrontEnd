import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { ApiError } from '@/lib/api'
import { explainError, explainStoredError, isUpstreamUnreachableCode } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { fetchDeployment, fetchDeploymentFailure, fetchDeploymentTimeline, deleteDeployment, deploymentsKeys } from '@/lib/resources/deployments'
import { fetchReservedPrice, renewReservedDeployment, type ReservedDuration } from '@/lib/resources/reservedEndpoints'
import { ConfirmDialog, CONFIRM_TOKEN } from '@/components/ui/confirm-dialog'
import { Label, Select } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { ProgressGrid } from './deployment-detail/ProgressGrid'
import { ServiceAccessPanel } from './deployment-detail/ServiceAccessPanel'
import { DeploymentFailureDetail } from './deployment-detail/DeploymentFailureDetail'
import { TimelineGrid } from './deployment-detail/TimelineGrid'
import { JsonViewer } from '@/components/JsonViewer'
import { Check, ChevronLeft, Copy } from 'lucide-react'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { useTranslation } from 'react-i18next'
import { deployVersionUrl } from './training/outputLinks'
import { useLocale } from '@/stores/locale'
import { CopyableId } from '@/components/CopyableId'
import { DetailList } from '@/components/DetailList'
import { fetchModel, fetchModelVersion, modelsKeys } from '@/lib/resources/models'
import { copyText, formatDateLocale } from '@/lib/unwrap'
import { formatDeclaredSpec } from '@/lib/declaredSpec'
import { reservedExpiryState, resolveColdStartDisplay, toDeploymentView } from '@/lib/deploymentView'
import { ColdStartProgress } from '@/components/ColdStartProgress'
import { formatJsonPretty, formatPrice } from '@/lib/format'
import { safeHttpUrl } from '@/lib/utils'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import type { Deployment } from '@/types/api'
import { isDeploymentPollable, isDeploymentPreDelivery, PLAYGROUND_ENTRY_STATES } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

const backLinkCls =
  'inline-flex min-h-10 h-10 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:bg-enterprise-raised hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none shrink-0'

export function DeploymentDetail() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'deploymentDetail.selectOrg', illustration: 'deployments' })
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [renewDuration, setRenewDuration] = useState<ReservedDuration>('week')
  const [endpointCopied, setEndpointCopied] = useState(false)
  const [curlCopied, setCurlCopied] = useState(false)
  const [renewConfirm, setRenewConfirm] = useState(false)
  const [releaseConfirm, setReleaseConfirm] = useState(false)

  const q = useOrgQuery(
    deploymentsKeys.detail(id ?? ''),
    (orgId) => fetchDeployment(orgId, id ?? ''),
    {
      enabled: !!id,
      pollWhile: (data) => (data?.state ? isDeploymentPollable(data.state) : false),
      pollMs: DEPLOYMENT_POLL_MS,
    },
  )

  const detailNotFound =
    q.isError && q.error instanceof ApiError && q.error.status === 404
  const failureQ = useOrgQuery(
    deploymentsKeys.failure(id ?? ''),
    (orgId) => fetchDeploymentFailure(orgId, id ?? ''),
    { enabled: !!id && detailNotFound },
  )

  const timelineQ = useOrgQuery(
    deploymentsKeys.timeline(id ?? ''),
    (orgId) => fetchDeploymentTimeline(orgId, id ?? ''),
    {
      enabled: !!id,
      pollWhile: (tl) => (tl ? isDeploymentPollable(tl.state) : false),
      pollMs: DEPLOYMENT_POLL_MS,
    },
  )

  const modelQ = useOrgQuery(
    modelsKeys.detail(q.data?.modelId ?? ''),
    (orgId) => fetchModel(orgId, q.data!.modelId),
    { enabled: !!q.data?.modelId, retry: false, refetchOnWindowFocus: false },
  )
  const versionQ = useOrgQuery(
    modelsKeys.version(q.data?.modelId ?? '', q.data?.versionId ?? ''),
    (orgId) => fetchModelVersion(orgId, q.data!.modelId, q.data!.versionId),
    { enabled: !!q.data?.modelId && !!q.data?.versionId, retry: false, refetchOnWindowFocus: false },
  )

  const d: Deployment | undefined = q.data as Deployment | undefined
  const view = d ? toDeploymentView(d) : null
  const isPrepaid = view?.kind === 'reserved' && view.prepaid
  const reservedPriceQ = useOrgQuery(
    deploymentsKeys.reservedPrice(id ?? ''),
    (orgId) => fetchReservedPrice(orgId, id ?? ''),
    { enabled: !!id && isPrepaid },
  )
  const renewTiers = reservedPriceQ.data?.tiers ?? []
  const firstAvailableRenew = renewTiers.find((tier) => tier.availability !== 'unavailable')
  const preferredRenewAvailable = renewTiers.some((tier) => tier.duration === renewDuration && tier.availability !== 'unavailable')
  const effectiveRenewDuration: ReservedDuration =
    renewTiers.length > 0 && !preferredRenewAvailable && firstAvailableRenew ? firstAvailableRenew.duration : renewDuration
  const renewTier = renewTiers.find((tier) => tier.duration === effectiveRenewDuration) ?? null
  const renewUnavailable = renewTier?.availability === 'unavailable' || (renewTiers.length > 0 && !firstAvailableRenew)
  const [nowTick, setNowTick] = useState(() => Date.now())
  const reservedUntilValue = view?.kind === 'reserved' ? view.reservedUntil : null
  useEffect(() => {
    if (!reservedUntilValue) return
    const until = Date.parse(reservedUntilValue)
    if (Number.isNaN(until)) return
    const ms = until - Date.now()
    const timer = window.setTimeout(() => setNowTick(Date.now()), ms > 0 ? Math.min(ms + 250, 2_147_483_647) : 0)
    const interval = window.setInterval(() => setNowTick(Date.now()), 60_000)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(interval)
    }
  }, [reservedUntilValue])
  const expiry = view?.kind === 'reserved' ? reservedExpiryState(view.reservedUntil, nowTick) : ({ kind: 'unknown' } as const)
  const termExpired = expiry.kind === 'expired'
  const renew = useOrgMutation(
    (orgId, duration: ReservedDuration) =>
      renewReservedDeployment(orgId, id ?? '', duration, view?.kind === 'reserved' ? (view.reservedUntil ?? '') : ''),
    {
      onSuccess: () => {
        setRenewConfirm(false)
        void qc.invalidateQueries({ queryKey: deploymentsKeys.detail(id ?? '')(activeOrgId) })
        toast({ variant: 'success', title: t('deploymentDetail.reserved.renewedTitle'), description: t('deploymentDetail.reserved.renewedDesc') })
      },
      onError: (e: unknown) => {
        setRenewConfirm(false)
        const msg = explainError(e, { scope: 'deployments', fallback: t('deploymentDetail.reserved.renewFailed'), t }).message
        toast({ variant: 'error', title: t('deploymentDetail.reserved.renewFailed'), description: msg })
      },
    },
  )

  const release = useOrgMutation(
    (orgId) => deleteDeployment(orgId, id ?? ''),
    {
      onSuccess: () => {
        setReleaseConfirm(false)
        void qc.invalidateQueries({ queryKey: deploymentsKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('deploymentDetail.releasedTitle'), description: t('deploymentDetail.releasedDesc') })
        navigate('/deployments')
      },
      onError: (e: unknown) => {
        setReleaseConfirm(false)
        const msg = explainError(e, { scope: 'deployments', fallback: t('deploymentDetail.releaseFailed'), t }).message
        toast({ variant: 'error', title: t('deploymentDetail.releaseFailed'), description: msg })
      },
    },
  )

  if (orgGuard.state !== 'ready' || !activeOrgId) return <BlueprintShell>{orgGuard.node}</BlueprintShell>
  if (q.isLoading) return <BlueprintShell><div className="p-4"><ListSkeleton count={3} /></div></BlueprintShell>
  if (q.isError) {
    const err = q.error as unknown
    const status = err instanceof ApiError ? err.status : 0
    return (
      <BlueprintShell>
        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <Link to="/deployments" aria-label={t('deploymentDetail.backAria')} className={backLinkCls}>
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('deploymentDetail.backToDeployments')}
          </Link>
        </div>
        <div className="space-y-3 p-4">
          {status === 404 ? (
            <DeploymentFailureDetail failureQ={failureQ} />
          ) : (
            <ListError
              message={`${status ? `${status} ` : ''}${explainError(q.error, { scope: 'deployments', fallback: t('deploymentDetail.loadFailed'), t }).message}`}
              onRetry={() => q.refetch()}
            />
          )}
          {status === 404 && failureQ.isError ? (
            <p className="text-xs leading-5 text-enterprise-muted">
              {t('deploymentDetail.notFoundHint')} — {t('deploymentDetail.availableIds')}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="font-sans text-enterprise-muted">{t('deploymentDetail.requested')}</span>
            <CopyableId id={id} len={12} />
          </div>
        </div>
      </BlueprintShell>
    )
  }

  if (!d) {
    return (
      <BlueprintShell>
        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <Link to="/deployments" aria-label={t('deploymentDetail.backAria')} className={backLinkCls}>
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('deploymentDetail.backToDeployments')}
          </Link>
        </div>
        <div className="p-4">
          <EmptyState
            illustration="deployments"
            title={t('deploymentDetail.notFound404')}
            description={t('deploymentDetail.availableIds')}
            action={
              <span className="flex flex-wrap items-center justify-center gap-2">
                <CopyableId id={id} len={12} />
                <Link
                  to="/deployments"
                  className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                >
                  {t('deploymentDetail.backToDeploymentsBtn')}
                </Link>
              </span>
            }
          />
        </div>
      </BlueprintShell>
    )
  }

  const isPolling = isDeploymentPollable(d.state)
  const activeState = d.state
  const coldStartDisplay = resolveColdStartDisplay(d)
  const coldStartProgress = coldStartDisplay?.kind === 'progress' ? coldStartDisplay.progress : null
  const coldStartWait = coldStartDisplay?.kind === 'estimate' ? coldStartDisplay.wait : null

  const failure = timelineQ.data?.failure
  const repairSource = !!failure?.code && isUpstreamUnreachableCode(failure.code)
  const failureText = failure
    ? explainStoredError(failure.code, t, t('deploymentDetail.timeline.unknownFailure'))
    : ''
  const declaredSpec = view?.kind === 'reserved' ? view.promise : null
  const legacyPackage = view?.kind === 'reserved' && view.legacy
  const durationLabel = view?.kind === 'reserved' && view.reservedDuration
    ? t(`deploymentDetail.reserved.duration${view.reservedDuration.charAt(0).toUpperCase()}${view.reservedDuration.slice(1)}`)
    : '—'

  const endpointHref = d.endpointUrl ? safeHttpUrl(d.endpointUrl) : null
  const modelLabel = modelQ.data?.name?.trim() ? modelQ.data.name.trim() : null
  const versionLabel = versionQ.data
    ? (typeof versionQ.data.tag === 'string' && versionQ.data.tag.trim()
      ? versionQ.data.tag.trim()
      : versionQ.data.versionNumber != null
        ? `#${versionQ.data.versionNumber}`
        : null)
    : null
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://togence.com'
  const endpointBase = endpointHref ? (d.endpointUrl ?? '').trim().replace(/\/+$/, '') : ''
  const curlUrl = endpointBase.endsWith('/api/v1/chat/completions')
    ? endpointBase
    : endpointBase.endsWith('/api/v1')
      ? `${endpointBase}/chat/completions`
      : `${origin}/api/v1/chat/completions`
  const curlPayload = `'${formatJsonPretty({ model: d.name, messages: [{ role: 'user', content: t('deploymentDetail.curlExample.prompt') }], stream: true }).replace(/'/g, "'\\''")}'`
  const curlExample = `curl -X POST "${curlUrl}" \\\n  -H "Authorization: Bearer $TOGENCE_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d ${curlPayload}`
  const handleCopyEndpoint = async () => {
    if (!d.endpointUrl || !(await copyText(d.endpointUrl))) return
    setEndpointCopied(true)
    window.setTimeout(() => setEndpointCopied(false), 1800)
  }
  const handleCopyCurl = async () => {
    if (!(await copyText(curlExample))) return
    setCurlCopied(true)
    window.setTimeout(() => setCurlCopied(false), 1800)
  }

  const pollPill = (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-enterprise-subtle"
      role="status"
    >
      <span aria-hidden="true" className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-border'}`} />
      <span>{termExpired ? t('deploymentDetail.expiry.pillExpired') : isPolling ? t('deploymentDetail.polling') : t('deploymentDetail.monitorIdle')}</span>
    </span>
  )

  return (
    <BlueprintShell>
      <div className="workflow-detail">
        <div className="workflow-title flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4" aria-live="polite" aria-atomic="true">
          <Link to="/deployments" aria-label={t('deploymentDetail.backAria')} className={backLinkCls}>
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('deploymentDetail.backToDeployments')}
          </Link>
          <div className="min-w-0">
            <p className="font-mono text-xs text-enterprise-muted">{t('deploymentDetail.eyebrow')}</p>
            <h1 className="min-w-0 break-all font-mono text-[clamp(1.25rem,2.5vw,1.75rem)] font-bold leading-tight tracking-[-0.02em] text-enterprise-text">{d.name}</h1>
          </div>
          <span key={d.state} className={`inline-flex items-center ${d.state === 'ready' && !termExpired ? 'landing-stamp' : ''}`}>
            {(() => {
              const h = humanStateLabel(d.state, { t, domain: 'deployment' })
              return (
                <Badge variant={termExpired ? 'secondary' : stateBadge(d.state)} title={h.hint ? `${h.label} · ${h.hint}` : d.state} className="shrink-0 whitespace-nowrap font-mono text-xs">{h.label}</Badge>
              )
            })()}
          </span>
          {termExpired ? (
            <Badge variant="secondary" className="shrink-0 whitespace-nowrap font-mono text-xs">
              {t('deploymentDetail.expiry.expiredTitle')}
            </Badge>
          ) : null}
          <span className="flex items-center gap-2 break-all font-mono text-xs text-enterprise-muted">
            <CopyableId id={d.id} len={8} />
          </span>
          <span className="ml-auto">{pollPill}</span>
          <span className="sr-only" aria-live="polite" aria-atomic="true">{isPolling ? t('deploymentDetail.pollingAria') : t('deploymentDetail.monitorIdle')}</span>
          <p className="w-full text-xs text-enterprise-muted">{t('deploymentDetail.modelFieldHint')}</p>
        </div>

        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          {(expiry.kind === 'expired' || expiry.kind === 'expiring') && (
            <BlueprintGridCell className="bg-enterprise-surface p-4">
              <div className="flex flex-wrap items-center gap-3" role="status">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-enterprise-text">
                    {expiry.kind === 'expired' ? t('deploymentDetail.expiry.expiredTitle') : t('deploymentDetail.expiry.expiringTitle', { days: expiry.daysLeft })}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-enterprise-muted">
                    {expiry.kind === 'expired' ? t('deploymentDetail.expiry.expiredDesc') : t('deploymentDetail.expiry.expiringDesc')}
                    {view?.kind === 'reserved' && view.reservedUntil ? ` ${t('deploymentDetail.details.reservedUntil')}: ${formatDateLocale(view.reservedUntil, locale)}` : ''}
                  </p>
                </div>
                <a
                  href="#dep-renew"
                  className="inline-flex min-h-9 items-center rounded-full bg-enterprise-indigo px-4 text-xs font-medium text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                >
                  {termExpired ? t('deploymentDetail.expiry.renewNowExpired') : t('deploymentDetail.expiry.renewNow')}
                </a>
              </div>
            </BlueprintGridCell>
          )}
          {expiry.kind !== 'expired' && d.state !== 'failed' && (
          <ServiceAccessPanel
            deployment={d}
            canPlayground={PLAYGROUND_ENTRY_STATES.has(d.state)}
            curlExample={d.state === 'ready' ? curlExample : null}
            curlCopied={curlCopied}
            onCopyCurl={() => void handleCopyCurl()}
            onRefresh={() => void q.refetch()}
            onRelease={() => setReleaseConfirm(true)}
            termLines={[
              { label: t('deploymentDetail.details.reservedDuration'), value: durationLabel },
              ...(view?.kind === 'reserved' && view.prepaid
                ? [
                    {
                      label: t('deploymentDetail.details.reservedUntil'),
                      value: view.reservedUntil ? formatDateLocale(view.reservedUntil, locale) : '—',
                    },
                  ]
                : []),
            ]}
            showRenewJump={view?.kind === 'reserved' && view.prepaid}
          />
          )}
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('deploymentDetail.details.title')}</h2>
              <p className="text-xs leading-4 text-enterprise-muted">{t('deploymentDetail.details.desc')}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="flex flex-col bg-enterprise-surface p-4">
            <DetailList
              items={[
                {
                  key: 'modelId',
                  label: t('deploymentDetail.details.modelId'),
                  value: modelLabel ? (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span className="font-medium text-enterprise-text">{modelLabel}</span>
                      <CopyableId id={d.modelId} len={12} />
                    </span>
                  ) : (
                    <CopyableId id={d.modelId} len={12} />
                  ),
                },
                {
                  key: 'versionId',
                  label: t('deploymentDetail.details.versionId'),
                  value: versionLabel ? (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span className="break-all font-medium text-enterprise-text">{versionLabel}</span>
                      <CopyableId id={d.versionId} len={12} />
                    </span>
                  ) : (
                    <CopyableId id={d.versionId} len={12} />
                  ),
                },
                {
                  key: 'declaredSpec',
                  label: t('deploymentDetail.details.declaredSpec'),
                  value: declaredSpec ? (
                    <span className="font-mono tabular-nums">{formatDeclaredSpec(declaredSpec)}</span>
                  ) : legacyPackage ? (
                    <Badge variant="secondary">{t('deployments.legacyPackage')}</Badge>
                  ) : (
                    '—'
                  ),
                },
                { key: 'reservedDuration', label: t('deploymentDetail.details.reservedDuration'), value: durationLabel },
                {
                  key: 'endpointUrl',
                  label: t('deploymentDetail.details.endpointUrl'),
                  value: d.endpointUrl ? (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {termExpired ? (
                        <span className="break-all text-enterprise-muted">{d.endpointUrl}</span>
                      ) : endpointHref ? (
                        <a href={endpointHref} target="_blank" rel="noreferrer" className="break-all underline decoration-enterprise-border underline-offset-4 hover:text-enterprise-text">
                          {d.endpointUrl}
                        </a>
                      ) : (
                        <span className="break-all text-enterprise-muted">{d.endpointUrl}</span>
                      )}
                      {d.state === 'ready' && !termExpired ? (
                        <Button type="button" size="sm" variant="outline" onClick={() => void handleCopyEndpoint()} className="h-7 shrink-0 gap-1 px-2.5 text-xs">
                          {endpointCopied ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                          {endpointCopied ? t('common.copied') : t('common.copy')}
                        </Button>
                      ) : null}
                    </span>
                  ) : (
                    <span className="text-enterprise-muted">
                      {d.state === 'failed'
                        ? t('deploymentDetail.details.unavailable')
                        : isDeploymentPollable(d.state)
                          ? t('deploymentDetail.details.availableWhenReady')
                          : '—'}
                    </span>
                  ),
                },
                { key: 'createdAt', label: t('deploymentDetail.details.createdAt'), value: formatDateLocale(d.createdAt, locale) },
                ...(view?.kind === 'reserved' && view.prepaid
                  ? [
                      {
                        key: 'billingMode',
                        label: t('deploymentDetail.details.billingMode'),
                        value: t('deploymentDetail.reserved.prepaid'),
                      },
                      {
                        key: 'reservedUntil',
                        label: t('deploymentDetail.details.reservedUntil'),
                        value: view.reservedUntil ? formatDateLocale(view.reservedUntil, locale) : '—',
                      },
                    ]
                  : []),
              ]}
            />
            {d.state === 'failed' && (
              <div className="order-first mb-5 space-y-2 border-l-4 border-enterprise-danger pl-4">
                <ListError message={`${t('deploymentDetail.failed.title')} — ${repairSource ? failureText : [t('deploymentDetail.failed.desc'), failureText].filter(Boolean).join(' · ')}`} />
                <p className="text-xs leading-5 text-enterprise-muted">{t(repairSource ? 'studio.repair' : 'deploymentDetail.failureRecovery.hint')}</p>
                <div className="flex flex-wrap items-center gap-2">
                {!timelineQ.isLoading && <Link
                  to={repairSource ? '/models?new=1' : deployVersionUrl(d.modelId, d.versionId, d)}
                  className="inline-flex min-h-9 items-center rounded-control bg-enterprise-indigo px-4 text-xs font-medium tabular-nums text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                >
                  {t(repairSource ? 'models.importModel' : 'deploymentDetail.failed.createReplacement')}
                </Link>}
                <Button type="button" variant="outline" size="sm" onClick={() => { void q.refetch(); void timelineQ.refetch() }}>{t('deploymentDetail.failureRecovery.refresh')}</Button>
                {d.projectId && <Link className="text-sm text-enterprise-indigo" to={`/projects/${encodeURIComponent(d.projectId)}`}>{t('nav.projects')}</Link>}
                <Link className="text-sm text-enterprise-indigo" to={`/observability?tab=inspect&deploymentId=${encodeURIComponent(d.id)}`}>{t('consoleUx.handoff.inspectInObs')}</Link>
                <Link
                  to="/deployments"
                  className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium text-enterprise-text hover:border-enterprise-dim hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                >
                  {t('deploymentDetail.failureRecovery.viewAll')}
                </Link>
                </div>
              </div>
            )}
            {coldStartProgress ? (
              <div className="mt-3">
                <ColdStartProgress progress={coldStartProgress} />
              </div>
            ) : coldStartWait ? (
              <div className="mt-3">
                <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-3" role="status" aria-live="polite">
                  <p className="text-xs font-medium text-enterprise-text">{t('deploymentDetail.coldStart.estimate.label')}</p>
                  {coldStartWait.kind === 'percentile' ? (
                    <>
                      <p className="mt-1 text-xs leading-relaxed text-enterprise-muted">
                        {t('deploymentDetail.coldStart.estimate.percentile', { samples: coldStartWait.samples, p90: coldStartWait.p90Seconds })}
                      </p>
                      {coldStartWait.readyAt ? (
                        <p className="mt-1 font-mono text-xs tabular-nums text-enterprise-muted">
                          {t('deploymentDetail.coldStart.estimate.readyBy', { time: formatDateLocale(coldStartWait.readyAt, locale) })}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <p className="mt-1 text-xs leading-relaxed text-enterprise-muted">
                        {t('deploymentDetail.coldStart.estimate.interval', { samples: coldStartWait.samples, min: coldStartWait.minSeconds, max: coldStartWait.maxSeconds })}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-enterprise-muted">{t('deploymentDetail.coldStart.estimate.noEta')}</p>
                    </>
                  )}
                </div>
              </div>
            ) : null}
            {d.state === 'cold_starting' && !coldStartProgress && (
              <div className="mt-3">
                <div className="rounded-none border border-enterprise-indigo/20 bg-enterprise-indigo/10 p-3" role="status" aria-live="polite">
                  <div className="flex items-center gap-2 text-xs font-medium text-enterprise-indigo">
                    <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
                    {t('deploymentDetail.coldStart.title')}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-enterprise-indigo">
                    {t('deploymentDetail.coldStart.desc')}
                  </p>
                </div>
              </div>
            )}
            {view?.kind === 'reserved' && view.prepaid ? (
              <div id="dep-renew" className="mt-3 flex scroll-mt-24 flex-wrap items-end gap-3 rounded-none border border-enterprise-border bg-enterprise-bg p-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dep-renew-duration" className="text-xs tracking-wide">
                    {t('deploymentDetail.reserved.renewDuration')}
                  </Label>
                  <Select
                    id="dep-renew-duration"
                    value={effectiveRenewDuration}
                    onChange={(e) => setRenewDuration(e.target.value as ReservedDuration)}
                    className="w-auto min-w-[8rem]"
                  >
                    <option value="day" disabled={renewTiers.find((tier) => tier.duration === 'day')?.availability === 'unavailable'}>{t('deploymentDetail.reserved.durationDay')}</option>
                    <option value="week" disabled={renewTiers.find((tier) => tier.duration === 'week')?.availability === 'unavailable'}>{t('deploymentDetail.reserved.durationWeek')}</option>
                    <option value="month" disabled={renewTiers.find((tier) => tier.duration === 'month')?.availability === 'unavailable'}>{t('deploymentDetail.reserved.durationMonth')}</option>
                    <option value="quarter" disabled={renewTiers.find((tier) => tier.duration === 'quarter')?.availability === 'unavailable'}>{t('deploymentDetail.reserved.durationQuarter')}</option>
                  </Select>
                </div>
                <Button
                  type="button"
                  onClick={() => setRenewConfirm(true)}
                  disabled={renewUnavailable}
                  className="min-h-9 px-4 text-xs tabular-nums"
                >
                  {t('deploymentDetail.reserved.renew')}
                </Button>
                {renewTier ? (
                  <span className="pb-2 font-mono text-xs leading-4 tabular-nums text-enterprise-text">
                    {t('deploymentDetail.reserved.renewPrice', { price: formatPrice(renewTier.priceCents / 100, { locale }) })}
                  </span>
                ) : null}
                <span className="pb-2 text-xs leading-4 text-enterprise-muted">{termExpired ? t('deploymentDetail.reserved.renewHintExpired') : t('deploymentDetail.reserved.renewHint')}</span>
              </div>
            ) : null}
          </BlueprintGridCell>

          <details className="bg-enterprise-surface p-4" open={isDeploymentPreDelivery(d.state)}>
            <summary className="cursor-pointer font-medium">{t('deploymentDetail.progress.title')}</summary>
            <ProgressGrid activeState={activeState} pollPill={pollPill} />
            <TimelineGrid timelineQ={timelineQ} />
          </details>
        </BlueprintGrid>

        <div className="border-t border-enterprise-border bg-enterprise-bg p-4">
          <JsonViewer data={d} title={t('common.rawPayload')} variant="reference" collapsedLabel={t('deploymentDetail.rawPayloadCollapsed')} className="bg-enterprise-bg" />
        </div>
      </div>

      <ConfirmDialog
        open={renewConfirm}
        onOpenChange={(open) => {
          if (!open) setRenewConfirm(false)
        }}
        title={t('deploymentDetail.reserved.renewTitle')}
        description={
          renewTier
            ? t('deploymentDetail.reserved.renewDescriptionWithPrice', {
                duration: t(`deploymentDetail.reserved.duration${effectiveRenewDuration === 'day' ? 'Day' : effectiveRenewDuration === 'week' ? 'Week' : effectiveRenewDuration === 'month' ? 'Month' : 'Quarter'}`),
                price: formatPrice(renewTier.priceCents / 100, { locale }),
              })
            : t('deploymentDetail.reserved.renewDescription', {
                duration: t(`deploymentDetail.reserved.duration${effectiveRenewDuration === 'day' ? 'Day' : effectiveRenewDuration === 'week' ? 'Week' : effectiveRenewDuration === 'month' ? 'Month' : 'Quarter'}`),
              })
        }
        confirmText={t('deploymentDetail.reserved.renew')}
        cancelText={t('common.cancel')}
        variant="default"
        loading={renew.isPending}
        onConfirm={() => renew.mutate(effectiveRenewDuration)}
      />

      <ConfirmDialog
        open={releaseConfirm}
        onOpenChange={(open) => {
          if (!open) setReleaseConfirm(false)
        }}
        title={t('deploymentDetail.releaseTitle')}
        description={[
          t('deploymentDetail.releaseDesc', { name: d.name || d.id }),
          isPrepaid
            ? t(isDeploymentPreDelivery(d.state) ? 'deploymentDetail.releaseRefundPending' : 'deploymentDetail.releaseRefundServed')
            : undefined,
        ]
          .filter(Boolean)
          .join(' ')}
        confirmText={t('deploymentDetail.release')}
        cancelText={t('common.cancel')}
        variant="destructive"
        requirePhrase={CONFIRM_TOKEN.release}
        loading={release.isPending}
        onConfirm={() => release.mutate()}
        onCancel={() => setReleaseConfirm(false)}
      />
    </BlueprintShell>
  )
}
