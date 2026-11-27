import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { ApiError } from '@/lib/api'
import { isUpstreamUnreachableCode, explainError } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { fetchDeployment, fetchDeploymentFailure, fetchDeploymentTimeline, deleteDeployment, deploymentsKeys } from '@/lib/resources/deployments'
import { fetchReservedPrice, renewReservedDeployment, type ReservedDuration } from '@/lib/resources/reservedEndpoints'
import { ConfirmDialog, CONFIRM_TOKEN } from '@/components/ui/confirm-dialog'
import { Label, Select } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { ProgressGrid } from './deployment-detail/ProgressGrid'
import { DeploymentFailureDetail } from './deployment-detail/DeploymentFailureDetail'
import { TimelineGrid } from './deployment-detail/TimelineGrid'
import { JsonViewer } from '@/components/JsonViewer'
import { ChevronLeft } from 'lucide-react'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { CopyableId } from '@/components/CopyableId'
import { DetailList } from '@/components/DetailList'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { formatDeclaredSpec } from '@/lib/declaredSpec'
import { toDeploymentView, resolveColdStartWait } from '@/lib/deploymentView'
import { formatPrice } from '@/lib/format'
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
  // Hook-order safety: useOrgGuard runs unconditionally and its node renders
  // only after ALL hooks below — a deep link arriving before the org store
  // rehydrates used to short-circuit past useOrgMutation, and the hook count
  // grew on the next render ("Rendered more hooks than during the previous
  // render", caught by RouteErrorBoundary). Same pattern as ModelDetail.
  const orgGuard = useOrgGuard({ titleKey: 'deploymentDetail.selectOrg', illustration: 'deployments' })
  const qc = useQueryClient()
  const { toast } = useToast()
  // Track B renewal state — a renew debits the wallet up front (ConfirmDialog).
  const [renewDuration, setRenewDuration] = useState<ReservedDuration>('week')
  const [renewConfirm, setRenewConfirm] = useState(false)
  // gh #79 — the release dialog. Releasing is terminal, so it sits behind a
  // typed token rather than a plain confirm.
  const [releaseConfirm, setReleaseConfirm] = useState(false)

  // GET /deployments/:id → { deployment } — the peeler's 'deployment' singleton
  // (id-guarded) returns the row for both the mock and the real backend.
  const q = useOrgQuery(
    deploymentsKeys.detail(id ?? ''),
    (orgId) => fetchDeployment(orgId, id ?? ''),
    {
      enabled: !!id,
      pollWhile: (data) => {
        const s = data?.state
        return s ? isDeploymentPollable(s) : false
      },
      pollMs: DEPLOYMENT_POLL_MS,
    },
  )

  // The row may be hard-deleted while its durable analytics fact survives. Only
  // a detail 404 opens this read face; auth/server failures keep their own error.
  const detailNotFound =
    q.isError && q.error instanceof ApiError && q.error.status === 404
  const failureQ = useOrgQuery(
    deploymentsKeys.failure(id ?? ''),
    (orgId) => fetchDeploymentFailure(orgId, id ?? ''),
    { enabled: !!id && detailNotFound },
  )

  // GET /deployments/:id/timeline — event-level bring-up/failure record. Polls on
  // the same cadence while the deployment is in a non-terminal state.
  const timelineQ = useOrgQuery(
    deploymentsKeys.timeline(id ?? ''),
    (orgId) => fetchDeploymentTimeline(orgId, id ?? ''),
    {
      enabled: !!id,
      pollWhile: (tl) => (tl ? isDeploymentPollable(tl.state) : false),
      pollMs: DEPLOYMENT_POLL_MS,
    },
  )

  const d: Deployment | undefined = q.data as Deployment | undefined
  const view = d ? toDeploymentView(d) : null
  // The tier table of a bought package (ADR-0052): what each window costs
  // and whether it can be opened right now. It names a duration, a price and
  // an availability — never the machine behind it. Only a prepaid reserved
  // endpoint has one (the endpoint answers 409 on anything else).
  const isPrepaid = view?.kind === 'reserved' && view.prepaid
  const reservedPriceQ = useOrgQuery(
    deploymentsKeys.reservedPrice(id ?? ''),
    (orgId) => fetchReservedPrice(orgId, id ?? ''),
    { enabled: !!id && isPrepaid },
  )
  const renewTiers = reservedPriceQ.data?.tiers ?? []
  const renewTier = renewTiers.find((tier) => tier.duration === renewDuration) ?? null
  // A window the platform will not open is not offered for renewal.
  const renewUnavailable = renewTier?.availability === 'unavailable'
  const renew = useOrgMutation(
    // Track B renew is CAS on reservedUntil — pass the observed expiry so a
    // stale view answers 409 (refetch) instead of silently double-extending.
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
        // The taxonomy owns the copy: a renewal refused for lack of
        // measurement (ADR-0052 #56) is a VERDICT, not a fault, and it says
        // so — no retry, the endpoint keeps serving until its window ends.
        const msg = explainError(e, { scope: 'deployments', fallback: t('deploymentDetail.reserved.renewFailed'), t }).message
        toast({ variant: 'error', title: t('deploymentDetail.reserved.renewFailed'), description: msg })
      },
    },
  )

  // gh #79 — 释放端点. `DELETE /deployments/:id` existed on the wire from the
  // start; the console never wired it, so a paid endpoint could only end by
  // expiry and a wrong purchase could not be corrected.
  const release = useOrgMutation(
    (orgId) => deleteDeployment(orgId, id ?? ''),
    {
      onSuccess: () => {
        setReleaseConfirm(false)
        // One prefix invalidates everything the row feeds: the detail, the
        // timeline and the list it drops out of.
        void qc.invalidateQueries({ queryKey: deploymentsKeys.all(activeOrgId) })
        toast({ variant: 'success', title: t('deploymentDetail.releasedTitle'), description: t('deploymentDetail.releasedDesc') })
      },
      onError: (e: unknown) => {
        setReleaseConfirm(false)
        const msg = explainError(e, { scope: 'deployments', fallback: t('deploymentDetail.releaseFailed'), t }).message
        toast({ variant: 'error', title: t('deploymentDetail.releaseFailed'), description: msg })
      },
    },
  )

  if (orgGuard.state !== 'ready' || !activeOrgId)
    return (
      <BlueprintShell>
        {orgGuard.node}
      </BlueprintShell>
    )
  if (q.isLoading)
    return (
      <BlueprintShell>
        <div className="p-4">
          <ListSkeleton count={3} />
        </div>
      </BlueprintShell>
    )
  if (q.isError) {
    const err = q.error as unknown
    const status = err instanceof ApiError ? err.status : 0
    const nameText = String(id ?? '')
    const nameShort = shortId(nameText, 12)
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
            <span className="text-enterprise-muted" title={nameText}>{nameShort}</span>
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
  // gh #278 — the warming wait, resolved once by the view layer. Null off the
  // warming states and when the slice has no measurement, so nothing renders.
  const coldStartWait = resolveColdStartWait(d)

  // formatApiError-style "code: message" from the timeline failure record, when
  // present — except the ADR-0045 dead-upstream-link code, which renders the
  // remediation copy (fix the repo on ModelScope or re-import) instead.
  const failure = timelineQ.data?.failure
  const failureText = failure
    ? isUpstreamUnreachableCode(failure.code ?? '')
      ? t('deployments.error.upstreamUnreachable')
      : [failure.code, failure.cause].filter(Boolean).join(': ')
    : ''
  // ADR-0052 / #47: the row is a purchase PROMISE — the declared spec the
  // quote was solved for, not a machine. A package bought before the promise
  // contract carries none and is labelled 历史包 instead of getting an
  // invented promise.
  const declaredSpec = view?.kind === 'reserved' ? view.promise : null
  const legacyPackage = view?.kind === 'reserved' && view.legacy
  const durationLabel = view?.kind === 'reserved' && view.reservedDuration
    ? t(`deploymentDetail.reserved.duration${view.reservedDuration.charAt(0).toUpperCase()}${view.reservedDuration.slice(1)}`)
    : '—'

  // REACT-URL-001 (security spec): endpointUrl is server data that becomes a
  // navigation target — only http(s) may render as a link; any other scheme
  // (javascript:, data:, …) degrades to inert muted text at the same spot.
  const endpointHref = d.endpointUrl ? safeHttpUrl(d.endpointUrl) : null

  // Poll-status pill — deliberately NOT a second state display: the badge in
  // the header is the deployment lifecycle, this pill only says whether the
  // 5s poll loop is live. Copy + tooltip keep the two apart (#8 dogfood note).
  const pollPill = (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-enterprise-border bg-enterprise-surface px-2.5 py-1 text-xs tabular-nums text-enterprise-muted"
      role="status"
      title={t('deploymentDetail.pollPillHint')}
    >
      <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 rounded-full motion-reduce:animate-none ${isPolling ? 'bg-enterprise-indigo landing-status-pulse' : 'bg-enterprise-border'}`} />
      <span className="text-center">{isPolling ? t('deploymentDetail.polling', { seconds: DEPLOYMENT_POLL_MS / 1000 }) : t('deploymentDetail.monitorIdle')}</span>
    </span>
  )

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* header — single back link + eyebrow + name + state badge + live poll pill */}
        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4" aria-live="polite" aria-atomic="true">
          <Link to="/deployments" aria-label={t('deploymentDetail.backAria')} className={backLinkCls}>
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('deploymentDetail.backToDeployments')}
          </Link>
          <div className="min-w-0">
            <p className="font-mono text-xs text-enterprise-muted">{t('deploymentDetail.eyebrow')}</p>
            <h1 className="min-w-0 break-all font-mono text-[clamp(1.25rem,2.5vw,1.75rem)] font-bold leading-tight tracking-[-0.02em] text-enterprise-text">{d.name}</h1>
          </div>
          <span key={d.state} className={`inline-flex items-center ${d.state === 'ready' ? 'landing-stamp' : ''}`}>
            {(() => {
              const h = humanStateLabel(d.state, { t, domain: 'deployment' })
              return (
                <Badge variant={stateBadge(d.state)} title={h.hint ? `${h.label} · ${h.hint}` : d.state} className="font-mono text-xs">{h.label}</Badge>
              )
            })()}
          </span>
          <span className="flex items-center gap-2 font-mono text-xs text-enterprise-muted break-all">
            <CopyableId id={d.id} len={8} />
          </span>
          <span className="ml-auto">{pollPill}</span>
          <span className="sr-only" aria-live="polite" aria-atomic="true">{isPolling ? t('deploymentDetail.pollingAria', { seconds: DEPLOYMENT_POLL_MS / 1000 }) : t('deploymentDetail.monitorIdle')}</span>
          <p className="w-full text-xs text-enterprise-muted">{t('deploymentDetail.modelFieldHint')}</p>
        </div>

        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
          {/* details */}
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('deploymentDetail.details.title')}</h2>
              <p className="text-xs leading-4 text-enterprise-muted">{t('deploymentDetail.details.desc')}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <DetailList
              items={[
                { key: 'modelId', label: t('deploymentDetail.details.modelId'), value: <CopyableId id={d.modelId} len={12} /> },
                { key: 'versionId', label: t('deploymentDetail.details.versionId'), value: <CopyableId id={d.versionId} len={12} /> },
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
                    endpointHref ? (
                      <a href={endpointHref} target="_blank" rel="noreferrer" className="break-all underline decoration-enterprise-border underline-offset-4 hover:text-enterprise-text">
                        {d.endpointUrl}
                      </a>
                    ) : (
                      <span className="break-all text-enterprise-muted">{d.endpointUrl}</span>
                    )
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
              <div className="mt-3 space-y-2">
                <ListError message={`${t('deploymentDetail.failed.title')} — ${t('deploymentDetail.failed.desc')}${failureText ? ` · ${failureText}` : ''}`} />
                <Link
                  to={`/deployments?modelId=${encodeURIComponent(d.modelId)}&versionId=${encodeURIComponent(d.versionId)}`}
                  className="inline-flex min-h-9 items-center rounded-full bg-enterprise-indigo px-4 text-xs font-medium tabular-nums text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                >
                  {t('deploymentDetail.failed.createReplacement')}
                </Link>
              </div>
            )}
            {coldStartWait ? (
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
            {d.state === 'cold_starting' && (
              <div className="mt-3">
                <div className="rounded-none border border-enterprise-indigo/20 bg-enterprise-indigo/10 p-3" role="status" aria-live="polite">
                  <div className="flex items-center gap-2 text-xs font-medium text-enterprise-indigo">
                    <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
                    {t('deploymentDetail.coldStart.title')}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-enterprise-indigo">
                    {t('deploymentDetail.coldStart.desc', { seconds: DEPLOYMENT_POLL_MS / 1000 })}
                  </p>
                </div>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                to={`/playground?deployment=${encodeURIComponent(d.name)}`}
                className={`inline-flex min-h-9 items-center rounded-full px-4 text-xs font-medium tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none ${PLAYGROUND_ENTRY_STATES.has(d.state) ? 'bg-enterprise-indigo text-white shadow-none hover:bg-enterprise-strong' : 'border border-enterprise-border bg-enterprise-surface text-enterprise-muted cursor-not-allowed opacity-50'}`}
              >
                {t('deploymentDetail.playground')}
              </Link>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void q.refetch()}
                className="min-h-9 px-4 text-xs tabular-nums"
              >
                {t('deploymentDetail.refresh')}
              </Button>
              {/* gh #79 — the release path. A `failed` row has nothing left to
                  release (that is what a release turns the row into), so the
                  control is not offered there. */}
              {d.state !== 'failed' ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setReleaseConfirm(true)}
                  className="min-h-9 px-4 text-xs tabular-nums"
                >
                  {t('deploymentDetail.release')}
                </Button>
              ) : null}
            </div>
            {view?.kind === 'reserved' && view.prepaid ? (
              <div className="mt-3 flex flex-wrap items-end gap-3 rounded-none border border-enterprise-border bg-enterprise-bg p-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dep-renew-duration" className="text-xs tracking-wide">
                    {t('deploymentDetail.reserved.renewDuration')}
                  </Label>
                  <Select
                    id="dep-renew-duration"
                    value={renewDuration}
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
                {/* What the renewal will debit — the tier price of the chosen
                    window, quoted by the platform (preview ≡ bill). */}
                {renewTier ? (
                  <span className="pb-2 font-mono text-xs leading-4 tabular-nums text-enterprise-text">
                    {t('deploymentDetail.reserved.renewPrice', { price: formatPrice(renewTier.priceCents / 100, { locale }) })}
                  </span>
                ) : null}
                <span className="pb-2 text-xs leading-4 text-enterprise-muted">{t('deploymentDetail.reserved.renewHint')}</span>
              </div>
            ) : null}
          </BlueprintGridCell>

          {/* progress */}
          <ProgressGrid activeState={activeState} pollPill={pollPill} />

          <TimelineGrid timelineQ={timelineQ} />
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
                duration: t(`deploymentDetail.reserved.duration${renewDuration === 'day' ? 'Day' : renewDuration === 'week' ? 'Week' : renewDuration === 'month' ? 'Month' : 'Quarter'}`),
                price: formatPrice(renewTier.priceCents / 100, { locale }),
              })
            : t('deploymentDetail.reserved.renewDescription', {
                duration: t(`deploymentDetail.reserved.duration${renewDuration === 'day' ? 'Day' : renewDuration === 'week' ? 'Week' : renewDuration === 'month' ? 'Month' : 'Quarter'}`),
              })
        }
        confirmText={t('deploymentDetail.reserved.renew')}
        cancelText={t('common.cancel')}
        variant="default"
        loading={renew.isPending}
        onConfirm={() => renew.mutate(renewDuration)}
      />

      {/* gh #79 — tier 3: what a release takes away cannot be given back. The
          money sentence follows ADR-0065 and the row's OWN state — a reserved
          endpoint deleted before delivery has its window reversed, one that
          already served does not. The console states the platform's rule; it
          quotes no amount, because the reversal is the platform's to compute. */}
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
