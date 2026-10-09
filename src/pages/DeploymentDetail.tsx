import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { ApiError, formatApiError } from '@/lib/api'
import { isUpstreamUnreachableCode } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { fetchDeployment, fetchDeploymentTimeline, deploymentsKeys } from '@/lib/resources/deployments'
import { renewReservedDeployment, type ReservedDeployment, type ReservedDuration } from '@/lib/resources/catalog'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Label, Select } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { JsonViewer } from '@/components/JsonViewer'
import { ChevronLeft } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { ListError } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/empty-state'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { CopyableId } from '@/components/CopyableId'
import { DetailList } from '@/components/DetailList'
import { idDisplayProps, formatDateTimeLocale } from '@/lib/unwrap'
import { safeHttpUrl } from '@/lib/utils'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import type { Deployment } from '@/types/api'
import { DEPLOYMENT_AUX_STATES, DEPLOYMENT_IDLE_BRANCH, DEPLOYMENT_MAIN_FLOW, isDeploymentPollable } from '@/lib/states'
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
  const orgGuard = useOrgGuard({ titleKey: 'deploymentDetail.selectOrg', illustration: 'deployments', className: 'p-4' })
  const qc = useQueryClient()
  const { toast } = useToast()
  // Track B renewal state — a renew debits the wallet up front (ConfirmDialog).
  const [renewDuration, setRenewDuration] = useState<ReservedDuration>('week')
  const [renewConfirm, setRenewConfirm] = useState(false)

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
  const renew = useOrgMutation(
    // Track B renew is CAS on reservedUntil — pass the observed expiry so a
    // stale view answers 409 (refetch) instead of silently double-extending.
    (orgId, duration: ReservedDuration) =>
      renewReservedDeployment(orgId, id ?? '', duration, (d as ReservedDeployment).reservedUntil ?? ''),
    {
      onSuccess: () => {
        setRenewConfirm(false)
        void qc.invalidateQueries({ queryKey: deploymentsKeys.detail(id ?? '')(activeOrgId) })
        toast({ variant: 'success', title: t('deploymentDetail.reserved.renewedTitle'), description: t('deploymentDetail.reserved.renewedDesc') })
      },
      onError: (e: unknown) => {
        setRenewConfirm(false)
        toast({ variant: 'error', title: t('deploymentDetail.reserved.renewFailed'), description: formatApiError(e, t('deploymentDetail.reserved.renewFailed')) })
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
        <div className="space-y-3 p-4" aria-busy="true" aria-label={t('common.loading')}>
          <Skeleton variant="shimmer" className="h-8 w-56" />
          <Skeleton variant="shimmer" className="h-[120px] w-full" />
          <div className="flex gap-2">
            <Skeleton variant="shimmer" className="h-8 w-32" />
            <Skeleton variant="shimmer" className="h-8 w-24" />
          </div>
        </div>
      </BlueprintShell>
    )
  if (q.isError) {
    const err = q.error as unknown
    const status = err instanceof ApiError ? err.status : 0
    const nameProps = idDisplayProps(id ?? '', { len: 12 })
    return (
      <BlueprintShell>
        <div className="flex flex-wrap items-center gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <Link to="/deployments" aria-label={t('deploymentDetail.backAria')} className={backLinkCls}>
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('deploymentDetail.backToDeployments')}
          </Link>
        </div>
        <div className="space-y-3 p-4">
          <ListError
            message={`${status ? `${status} ` : ''}${formatApiError(q.error, t('deploymentDetail.loadFailed'))}`}
            onRetry={() => q.refetch()}
          />
          {status === 404 ? (
            <p className="text-xs leading-5 text-enterprise-muted">
              {t('deploymentDetail.notFoundHint')} — {t('deploymentDetail.availableIds')}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="font-sans text-enterprise-muted">{t('deploymentDetail.requested')}</span>
            <CopyableId id={id} len={12} />
            <span className="text-enterprise-muted" title={nameProps.title}>{nameProps.short}</span>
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

  // formatApiError-style "code: message" from the timeline failure record, when
  // present — except the ADR-0045 dead-upstream-link code, which renders the
  // remediation copy (fix the repo on ModelScope or re-import) instead.
  const failure = timelineQ.data?.failure
  const failureText = failure
    ? isUpstreamUnreachableCode(failure.code ?? '')
      ? t('deployments.error.upstreamUnreachable')
      : [failure.code, failure.cause].filter(Boolean).join(': ')
    : ''
  const parallelValue =
    d.tensorParallelSize == null && d.pipelineParallelSize == null
      ? '—'
      : `TP:${d.tensorParallelSize ?? '—'} PP:${d.pipelineParallelSize ?? '—'}`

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
                { key: 'gpu', label: t('deploymentDetail.details.gpuTypeCount'), value: d.gpuType ? `${d.gpuType} × ${d.gpuCount}` : '—' },
                { key: 'parallel', label: t('deploymentDetail.details.tensorPipeline'), value: parallelValue },
                { key: 'idleTimeout', label: t('deploymentDetail.details.idleTimeout'), value: typeof d.idleTimeoutSeconds === 'number' ? `${d.idleTimeoutSeconds}s` : '—' },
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
                { key: 'createdAt', label: t('deploymentDetail.details.createdAt'), value: formatDateTimeLocale(d.createdAt, locale) },
                ...((d as ReservedDeployment).billingMode === 'prepaid'
                  ? [
                      {
                        key: 'billingMode',
                        label: t('deploymentDetail.details.billingMode'),
                        value: t('deploymentDetail.reserved.prepaid'),
                      },
                      {
                        key: 'reservedUntil',
                        label: t('deploymentDetail.details.reservedUntil'),
                        value: (d as ReservedDeployment).reservedUntil
                          ? formatDateTimeLocale((d as ReservedDeployment).reservedUntil as string, locale)
                          : '—',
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
                className={`inline-flex min-h-9 items-center rounded-full px-4 text-xs font-medium tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none ${['ready', 'idle', 'scaled_to_zero'].includes(d.state) ? 'bg-enterprise-indigo text-white shadow-none hover:bg-enterprise-strong' : 'border border-enterprise-border bg-enterprise-surface text-enterprise-muted cursor-not-allowed opacity-50'}`}
              >
                {t('deploymentDetail.playground')}
              </Link>
              <button
                onClick={() => void q.refetch()}
                className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium tabular-nums text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
              >
                {t('deploymentDetail.refresh')}
              </button>
            </div>
            {(d as ReservedDeployment).billingMode === 'prepaid' ? (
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
                    <option value="day">{t('deploymentDetail.reserved.durationDay')}</option>
                    <option value="week">{t('deploymentDetail.reserved.durationWeek')}</option>
                    <option value="month">{t('deploymentDetail.reserved.durationMonth')}</option>
                    <option value="quarter">{t('deploymentDetail.reserved.durationQuarter')}</option>
                  </Select>
                </div>
                <button
                  onClick={() => setRenewConfirm(true)}
                  className="inline-flex min-h-9 items-center rounded-full bg-enterprise-indigo px-4 text-xs font-medium tabular-nums text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
                >
                  {t('deploymentDetail.reserved.renew')}
                </button>
                <span className="pb-2 text-xs leading-4 text-enterprise-muted">{t('deploymentDetail.reserved.renewHint')}</span>
              </div>
            ) : null}
          </BlueprintGridCell>

          {/* progress */}
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('deploymentDetail.progress.title')}</h2>
              <p className="text-xs leading-4 text-enterprise-muted">{t('deploymentDetail.progress.desc', { seconds: DEPLOYMENT_POLL_MS / 1000 })}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2" aria-live="polite" aria-atomic="true">
              {pollPill}
              <span className="font-mono text-xs text-enterprise-muted">{t('deploymentDetail.progress.stateVia', { state: d.state })}</span>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium tracking-wide text-enterprise-muted">{t('deploymentDetail.progress.mainFlow')}</div>
              <BlueprintGrid className="gap-px bg-enterprise-border rounded-none overflow-hidden" cols={2}>
                {DEPLOYMENT_MAIN_FLOW.map((s, idx) => {
                  const n = String(idx + 1).padStart(2, '0')
                  const active = activeState === s
                  return (
                    <NumberedRow
                      key={s}
                      num={n}
                      title={s}
                      description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s })}
                      className={active ? 'bg-enterprise-indigo/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                    >
                      <span className="mt-1 inline-flex">
                        <Badge variant={stateBadge(s)} className={`font-mono text-xs${active ? ' ring-1 ring-enterprise-indigo/20' : ''}`}>{s}</Badge>
                      </span>
                    </NumberedRow>
                  )
                })}
              </BlueprintGrid>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium tracking-wide text-enterprise-muted">{t('deploymentDetail.progress.idleBranch')}</div>
              <BlueprintGrid className="gap-px bg-enterprise-border rounded-none overflow-hidden" cols={2}>
                {DEPLOYMENT_IDLE_BRANCH.map((s, idx) => {
                  const n = String(DEPLOYMENT_MAIN_FLOW.length + idx + 1).padStart(2, '0')
                  const active = activeState === s
                  return (
                    <NumberedRow
                      key={s}
                      num={n}
                      title={s}
                      description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s })}
                      className={active ? 'bg-enterprise-indigo/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                    >
                      <span className="mt-1 inline-flex">
                        <Badge variant={stateBadge(s)} className="font-mono text-xs">{s}</Badge>
                      </span>
                    </NumberedRow>
                  )
                })}
                {DEPLOYMENT_AUX_STATES.map((s, idx) => {
                  const n = String(DEPLOYMENT_MAIN_FLOW.length + DEPLOYMENT_IDLE_BRANCH.length + idx + 1).padStart(2, '0')
                  const active = activeState === s
                  return (
                    <NumberedRow
                      key={s}
                      num={n}
                      title={s}
                      description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s })}
                      className={active ? 'bg-enterprise-indigo/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                    >
                      <span className="mt-1 inline-flex">
                        <Badge variant={stateBadge(s)} className="font-mono text-xs">{s}</Badge>
                      </span>
                    </NumberedRow>
                  )
                })}
              </BlueprintGrid>
              <p className="text-xs text-enterprise-muted">{t('deploymentDetail.progress.autoScaleHint')}</p>
            </div>
          </BlueprintGridCell>

          {/* timeline */}
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('deploymentDetail.timeline.title')}</h2>
              <p className="text-xs leading-4 text-enterprise-muted">{t('deploymentDetail.timeline.desc')}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface p-4 space-y-4">
            {timelineQ.isLoading ? (
              <div className="space-y-2" aria-busy="true" aria-label={t('common.loading')}>
                <Skeleton variant="shimmer" className="h-6 w-full" />
                <Skeleton variant="shimmer" className="h-6 w-3/4" />
                <Skeleton variant="shimmer" className="h-6 w-1/2" />
              </div>
            ) : timelineQ.isError ? (
              <ListError message={formatApiError(timelineQ.error, t('deploymentDetail.timeline.loadFailed'))} onRetry={() => timelineQ.refetch()} />
            ) : timelineQ.data ? (
              <>
                {timelineQ.data.failure ? (
                  <div className="rounded-none border border-enterprise-danger bg-enterprise-surface p-4" role="alert">
                    <p className="font-serif text-sm font-bold text-enterprise-danger">{t('deploymentDetail.timeline.failureTitle')}</p>
                    <dl className="mt-2 space-y-1 font-mono text-xs text-enterprise-danger">
                      {timelineQ.data.failure.code ? (
                        <div className="flex flex-wrap gap-2">
                          <dt className="font-sans text-enterprise-danger/70">{t('deploymentDetail.timeline.failureCode')}</dt>
                          <dd className="break-all">{timelineQ.data.failure.code}</dd>
                        </div>
                      ) : null}
                      {timelineQ.data.failure.cause ? (
                        <div className="flex flex-wrap gap-2">
                          <dt className="font-sans text-enterprise-danger/70">{t('deploymentDetail.timeline.failureCause')}</dt>
                          <dd className="break-all">{timelineQ.data.failure.cause}</dd>
                        </div>
                      ) : null}
                      {timelineQ.data.failure.logTail ? (
                        <div className="mt-1">
                          <dt className="font-sans text-enterprise-danger/70">{t('deploymentDetail.timeline.failureLogTail')}</dt>
                          <dd>
                            <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-none border border-enterprise-border bg-enterprise-surface p-2 text-[11px] leading-5 text-enterprise-text">
                              {timelineQ.data.failure.logTail}
                            </pre>
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>
                ) : null}
                {timelineQ.data.events.length === 0 ? (
                  <p className="text-xs text-enterprise-muted">{t('deploymentDetail.timeline.empty')}</p>
                ) : (
                  <ol className="space-y-0" aria-label={t('deploymentDetail.timeline.title')}>
                    {timelineQ.data.events.map((ev, idx) => {
                      const suffix = ev.kind.split('.').pop() ?? ev.kind
                      const label = t(`deploymentDetail.timeline.kinds.${suffix}`, { defaultValue: ev.kind })
                      return (
                        <li key={`${ev.kind}:${ev.at}:${idx}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-enterprise-border py-2 last:border-0">
                          <span className="shrink-0 font-mono text-xs text-enterprise-muted">{formatDateTimeLocale(ev.at, locale)}</span>
                          <span className="font-mono text-xs font-medium text-enterprise-text">{label}</span>
                          {ev.code ? <span className="font-mono text-xs text-enterprise-muted">[{ev.code}]</span> : null}
                          {ev.cause ? <span className="min-w-0 flex-1 break-all font-mono text-xs text-enterprise-muted">{ev.cause}</span> : null}
                        </li>
                      )
                    })}
                  </ol>
                )}
              </>
            ) : null}
          </BlueprintGridCell>
        </BlueprintGrid>

        <div className="border-t border-enterprise-border bg-enterprise-bg p-4">
          <JsonViewer data={d} title={t('common.rawPayload')} defaultCollapsed variant="reference" collapsedLabel={t('deploymentDetail.rawPayloadCollapsed')} className="bg-enterprise-bg" />
        </div>
      </div>

      <ConfirmDialog
        open={renewConfirm}
        onOpenChange={(open) => {
          if (!open) setRenewConfirm(false)
        }}
        title={t('deploymentDetail.reserved.renewTitle')}
        description={t('deploymentDetail.reserved.renewDescription', {
          duration: t(`deploymentDetail.reserved.duration${renewDuration === 'day' ? 'Day' : renewDuration === 'week' ? 'Week' : renewDuration === 'month' ? 'Month' : 'Quarter'}`),
        })}
        confirmText={t('deploymentDetail.reserved.renew')}
        cancelText={t('common.cancel')}
        loading={renew.isPending}
        onConfirm={() => renew.mutate(renewDuration)}
      />
    </BlueprintShell>
  )
}
