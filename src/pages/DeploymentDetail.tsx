import { useParams, Link } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { ApiError, formatApiError } from '@/lib/api'
import { useOrgQuery } from '@/lib/queries'
import { fetchDeployment, fetchDeploymentTimeline, deploymentsKeys } from '@/lib/resources/deployments'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { JsonViewer } from '@/components/JsonViewer'
import { ChevronLeft, ChevronRight } from '@/components/ui/icon'
import { Skeleton } from '@/components/ui/skeleton'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { CopyableId } from '@/components/CopyableId'
import { DetailList } from '@/components/DetailList'
import { idDisplayProps, formatDateTimeLocale } from '@/lib/unwrap'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import type { Deployment } from '@/types/api'
import { DEPLOYMENT_AUX_STATES, DEPLOYMENT_IDLE_BRANCH, DEPLOYMENT_MAIN_FLOW, isDeploymentPollable } from '@/lib/states'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

export function DeploymentDetail() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()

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

  if (!activeOrgId) return <div className="text-sm text-enterprise-muted">{t('deploymentDetail.selectOrg')}</div>
  if (q.isLoading)
    return (
      <div className="space-y-3" aria-busy="true" aria-label={t('common.loading')}>
        <Skeleton variant="shimmer" className="h-8 w-56" />
        <Skeleton variant="shimmer" className="h-[120px] w-full" />
        <div className="flex gap-2">
          <Skeleton variant="shimmer" className="h-8 w-32" />
          <Skeleton variant="shimmer" className="h-8 w-24" />
        </div>
      </div>
    )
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
          <p className="font-mono text-xs font-semibold text-enterprise-danger">
            {status ? `${status} ` : ''}{displayCode}
          </p>
          <p className="mt-1 text-xs leading-5 text-enterprise-danger">
            {status === 404 ? t('deploymentDetail.notFoundHint') : t('deploymentDetail.loadFailed')}
          </p>
          {status === 404 ? <p className="mt-1 text-xs leading-5 text-enterprise-muted">{t('deploymentDetail.availableIds')}</p> : null}
          <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="text-enterprise-muted">{t('deploymentDetail.requested')}</span>
            <CopyableId id={id} len={12} />
            <span className="text-enterprise-muted" title={nameProps.title}>{nameProps.short}</span>
          </div>
          <div className="mt-3">
            <Link to="/deployments" className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {t('deploymentDetail.backToDeploymentsBtn')}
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
          <p className="font-mono text-xs font-semibold text-enterprise-danger">{t('deploymentDetail.notFound404')}</p>
          <p className="mt-1 text-xs leading-5 text-enterprise-muted">{t('deploymentDetail.availableIds')}</p>
          <div className="mt-2 flex items-center gap-2 font-mono text-xs">
            <CopyableId id={id} len={12} />
            <span className="text-enterprise-muted" title={nameProps.title}>{nameProps.short}</span>
          </div>
          <div className="mt-3">
            <Link to="/deployments" className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {t('deploymentDetail.backToDeploymentsBtn')}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const isPolling = isDeploymentPollable(d.state)
  const activeState = d.state

  // formatApiError-style "code: message" from the timeline failure record, when present.
  const failure = timelineQ.data?.failure
  const failureText = failure ? [failure.code, failure.cause].filter(Boolean).join(': ') : ''
  const parallelValue =
    d.tensorParallelSize == null && d.pipelineParallelSize == null
      ? '—'
      : `TP:${d.tensorParallelSize ?? '—'} PP:${d.pipelineParallelSize ?? '—'}`

  return (
    <div className="space-y-6">
      <nav aria-label={t('common.breadcrumb')} className="flex flex-wrap items-center gap-1 text-xs text-enterprise-muted">
        <Link to="/deployments" className="rounded-none px-1 py-0.5 hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
          {t('deploymentDetail.breadcrumbDeployments')}
        </Link>
        <span aria-hidden="true" className="text-enterprise-muted">
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
        </span>
        <span aria-current="page" className="max-w-[28ch] truncate font-medium text-enterprise-text" title={d.name}>
          {d.name}
        </span>
      </nav>

      <div className="flex flex-wrap items-center gap-3" aria-live="polite" aria-atomic="true">
        <Link
          to="/deployments"
          aria-label={t('deploymentDetail.backAria')}
          className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-none border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo shrink-0"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('deploymentDetail.backToDeployments')}
        </Link>
        <h1 className="min-w-0 break-all font-serif text-2xl font-bold tracking-tight text-enterprise-text text-balance">{d.name}</h1>
        <span key={d.state} className={`inline-flex items-center ${d.state === 'ready' ? 'landing-stamp' : ''}`}>
          {(() => {
            const h = humanStateLabel(d.state, { t, domain: 'deployment' })
            return (
              <Badge variant={stateBadge(d.state)} title={h.hint ? `${h.label} · ${h.hint}` : d.state} className="font-mono text-xs">{h.label}</Badge>
            )
          })()}
        </span>
        <div className="flex min-h-[20px] items-center gap-2 font-mono text-xs" aria-live="polite" aria-atomic="true">
          <span
            className={`inline-flex items-center gap-1.5 ${isDeploymentPollable(d.state) ? 'text-enterprise-indigo' : 'invisible'} motion-safe:transition-opacity motion-reduce:transition-none`}
            role="status"
            aria-hidden={!(isDeploymentPollable(d.state))}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
            {t('deploymentDetail.polling', { seconds: DEPLOYMENT_POLL_MS / 1000 })}
          </span>
          <span className="sr-only">{isDeploymentPollable(d.state) ? t('deploymentDetail.pollingAria', { seconds: DEPLOYMENT_POLL_MS / 1000 }) : t('deploymentDetail.idle')}</span>
        </div>
        <span className="flex items-center gap-2 font-mono text-xs text-enterprise-muted break-all">
          <CopyableId id={d.id} len={8} />
        </span>
        <p className="w-full font-mono text-xs text-enterprise-muted">{t('deploymentDetail.modelFieldHint')}</p>
      </div>

      <Card variant="result">
        <CardHeader>
          <CardTitle>{t('deploymentDetail.details.title')}</CardTitle>
          <CardDescription>{t('deploymentDetail.details.desc')}</CardDescription>
        </CardHeader>
        <CardContent>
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
                  <a href={d.endpointUrl} target="_blank" rel="noreferrer" className="break-all underline decoration-enterprise-border underline-offset-4 hover:text-enterprise-text">
                    {d.endpointUrl}
                  </a>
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
            ]}
          />
          {d.state === 'failed' && (
            <div className="mt-3">
              <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-4" role="alert">
                <p className="font-serif text-sm font-bold text-enterprise-danger">{t('deploymentDetail.failed.title')}</p>
                <p className="mt-1 text-xs leading-relaxed text-enterprise-danger">{t('deploymentDetail.failed.desc')}</p>
                {failureText ? (
                  <p className="mt-1 break-all font-mono text-xs text-enterprise-danger">{failureText}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to={`/deployments?modelId=${encodeURIComponent(d.modelId)}&versionId=${encodeURIComponent(d.versionId)}`}
                    className="inline-flex min-h-10 items-center rounded-none bg-enterprise-indigo px-3 text-xs font-medium text-white shadow-none hover:bg-[#6366F1]/90"
                  >
                    {t('deploymentDetail.failed.createReplacement')}
                  </Link>
                </div>
              </div>
            </div>
          )}
          {d.state === 'cold_starting' && (
            <div className="mt-3">
              <div className="rounded-none border border-[#6366F1]/20 bg-[#6366F1]/10 p-3" role="status" aria-live="polite">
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
              className={`inline-flex min-h-10 items-center rounded-none px-3 text-xs font-medium ${['ready', 'idle'].includes(d.state) ? 'bg-enterprise-indigo text-white shadow-none hover:bg-[#6366F1]/90' : 'border border-enterprise-border bg-enterprise-surface text-enterprise-muted cursor-not-allowed opacity-50'}`}
            >
              {t('deploymentDetail.playground')}
            </Link>
            <button
              onClick={() => void q.refetch()}
              className="inline-flex min-h-10 items-center rounded-none border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium hover:bg-enterprise-raised"
            >
              {t('deploymentDetail.refresh')}
            </button>
          </div>
        </CardContent>
      </Card>

      <Card variant="result">
        <CardHeader>
          <CardTitle>{t('deploymentDetail.progress.title')}</CardTitle>
          <CardDescription>{t('deploymentDetail.progress.desc', { seconds: DEPLOYMENT_POLL_MS / 1000 })}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex min-h-[20px] items-center gap-2 font-mono text-xs" aria-live="polite" aria-atomic="true">
            <span className={`inline-flex items-center gap-1.5 ${isDeploymentPollable(d.state) ? 'text-enterprise-indigo' : 'invisible'} motion-safe:transition-opacity motion-reduce:transition-none`} role="status">
              <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
              {t('deploymentDetail.polling', { seconds: DEPLOYMENT_POLL_MS / 1000 })}
            </span>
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
                    className={active ? 'bg-[#6366F1]/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                  >
                    <span className="mt-1 inline-flex">
                      <Badge variant={stateBadge(s)} className={active ? 'ring-1 ring-[#6366F1]/20' : '' + ' font-mono text-xs'}>{s}</Badge>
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
                    className={active ? 'bg-[#6366F1]/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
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
                    className={active ? 'bg-[#6366F1]/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                  >
                    <span className="mt-1 inline-flex">
                      <Badge variant={stateBadge(s)} className="font-mono text-xs">{s}</Badge>
                    </span>
                  </NumberedRow>
                )
              })}
            </BlueprintGrid>
            <p className="font-mono text-xs text-enterprise-muted">{t('deploymentDetail.progress.autoScaleHint')}</p>
          </div>
        </CardContent>
      </Card>

      <Card variant="result">
        <CardHeader>
          <CardTitle>{t('deploymentDetail.timeline.title')}</CardTitle>
          <CardDescription>{t('deploymentDetail.timeline.desc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {timelineQ.isLoading ? (
            <div className="space-y-2" aria-busy="true" aria-label={t('common.loading')}>
              <Skeleton variant="shimmer" className="h-6 w-full" />
              <Skeleton variant="shimmer" className="h-6 w-3/4" />
              <Skeleton variant="shimmer" className="h-6 w-1/2" />
            </div>
          ) : timelineQ.isError ? (
            <p className="font-mono text-xs text-enterprise-danger" role="alert">
              {formatApiError(timelineQ.error, t('deploymentDetail.timeline.loadFailed'))}
            </p>
          ) : timelineQ.data ? (
            <>
              {timelineQ.data.failure ? (
                <div className="rounded-none border border-enterprise-danger bg-enterprise-surface p-4" role="alert">
                  <p className="font-serif text-sm font-bold text-enterprise-danger">{t('deploymentDetail.timeline.failureTitle')}</p>
                  <dl className="mt-2 space-y-1 font-mono text-xs text-enterprise-danger">
                    {timelineQ.data.failure.code ? (
                      <div className="flex flex-wrap gap-2">
                        <dt className="text-enterprise-danger/70">{t('deploymentDetail.timeline.failureCode')}</dt>
                        <dd className="break-all">{timelineQ.data.failure.code}</dd>
                      </div>
                    ) : null}
                    {timelineQ.data.failure.cause ? (
                      <div className="flex flex-wrap gap-2">
                        <dt className="text-enterprise-danger/70">{t('deploymentDetail.timeline.failureCause')}</dt>
                        <dd className="break-all">{timelineQ.data.failure.cause}</dd>
                      </div>
                    ) : null}
                    {timelineQ.data.failure.logTail ? (
                      <div className="mt-1">
                        <dt className="text-enterprise-danger/70">{t('deploymentDetail.timeline.failureLogTail')}</dt>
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
                <p className="font-mono text-xs text-enterprise-muted">{t('deploymentDetail.timeline.empty')}</p>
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
        </CardContent>
      </Card>

      <JsonViewer data={d} title={t('common.rawPayload')} defaultCollapsed variant="reference" collapsedLabel={t('deploymentDetail.rawPayloadCollapsed')} className="bg-enterprise-bg" />
    </div>
  )
}
