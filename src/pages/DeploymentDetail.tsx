import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { JsonViewer } from '@/components/JsonViewer'
import { ChevronLeft, ChevronRight } from '@/components/ui/icon'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { CopyableId } from '@/components/CopyableId'
import { idDisplayProps, formatDateTimeLocale } from '@/lib/unwrap'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import type { Deployment } from '@/types/api'
import { DEPLOYMENT_POLL_MS } from '@/lib/constants'

const POLLING_STATES = ['creating', 'provisioning', 'loading', 'cold_starting', 'scaling_down'] as const
const MAIN_FLOW = ['creating', 'provisioning', 'loading', 'ready'] as const
const IDLE_BRANCH = ['idle', 'scaling_down', 'scaled_to_zero'] as const
const AUX_STATES = ['cold_starting', 'failed'] as const

export function DeploymentDetail() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()

  const q = useQuery({
    queryKey: ['deployment', id, activeOrgId],
    queryFn: async (): Promise<Deployment> => {
      const r = await apiFetch<{ deployment: Deployment } | Deployment>(`/deployments/${id}`, { orgId: activeOrgId ?? undefined })
      if (r && typeof r === 'object' && 'deployment' in r) {
        const rec = r as Record<string, unknown>
        const dep = rec.deployment
        if (dep && typeof dep === 'object') return dep as Deployment
      }
      return r as Deployment
    },
    enabled: !!id && !!activeOrgId,
    refetchInterval: (qq) => {
      const dep = qq.state.data as Deployment | undefined
      const s = dep?.state
      return s && (POLLING_STATES as readonly string[]).includes(s) ? DEPLOYMENT_POLL_MS : false
    },
  })

  if (!activeOrgId) return <div className="text-sm text-enterprise-muted">{t('deploymentDetail.selectOrg')}</div>
  if (q.isLoading) return <div className="text-sm text-enterprise-muted">{t('deploymentDetail.loading')}</div>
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

  const isPolling = (POLLING_STATES as readonly string[]).includes(d.state)
  const activeState = d.state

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
        <h1 className="font-serif text-2xl font-bold tracking-tight text-enterprise-text text-balance">{d.name}</h1>
        <span key={d.state} className="inline-flex items-center">
          {(() => {
            const h = humanStateLabel(d.state, { t, domain: 'deployment' })
            return (
              <Badge variant={stateBadge(d.state) as never} title={h.hint ? `${h.label} · ${h.hint}` : d.state} className="font-mono text-xs">{h.label}</Badge>
            )
          })()}
        </span>
        <div className="flex min-h-[20px] items-center gap-2 font-mono text-xs" aria-live="polite" aria-atomic="true">
          <span
            className={`inline-flex items-center gap-1.5 ${(POLLING_STATES as readonly string[]).includes(d.state) ? 'text-enterprise-indigo' : 'invisible'} motion-safe:transition-opacity motion-reduce:transition-none`}
            role="status"
            aria-hidden={!((POLLING_STATES as readonly string[]).includes(d.state))}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
            {t('deploymentDetail.polling', { seconds: DEPLOYMENT_POLL_MS / 1000 })}
          </span>
          <span className="sr-only">{(POLLING_STATES as readonly string[]).includes(d.state) ? t('deploymentDetail.pollingAria', { seconds: DEPLOYMENT_POLL_MS / 1000 }) : t('deploymentDetail.idle')}</span>
        </div>
        <span className="flex items-center gap-2 font-mono text-xs text-enterprise-muted break-all">
          <CopyableId id={d.id} len={8} />
          <span className="hidden sm:inline" title={idDisplayProps(d.name).title}>
            <CopyableId id={d.name} len={12} />
          </span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-none border border-enterprise-border bg-enterprise-surface px-3 py-2 font-mono text-xs">
        <span className="text-enterprise-muted">{t('deploymentDetail.deploymentName')}</span>
        <span className="font-medium text-enterprise-text break-all" title={idDisplayProps(d.name).title}>{d.name}</span>
        <CopyableId id={d.name} len={16} />
        <span className="ml-auto text-enterprise-muted hidden sm:inline">{t('deploymentDetail.modelFieldHint')}</span>
      </div>

      <Card variant="result">
        <CardHeader>
          <CardTitle>{t('deploymentDetail.details.title')}</CardTitle>
          <CardDescription>{t('deploymentDetail.details.desc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-none border border-enterprise-border">
            <table className="min-w-[720px] w-full text-left text-sm">
              <caption className="sr-only">{t('deploymentDetail.details.caption')}</caption>
              <thead className="bg-enterprise-raised text-xs text-enterprise-text font-mono">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">{t('deploymentDetail.details.field')}</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">{t('deploymentDetail.details.value')}</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-enterprise-border last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-enterprise-muted">{t('deploymentDetail.details.modelId')}</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">{d.modelId}</td>
                </tr>
                <tr className="border-b border-enterprise-border last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-enterprise-muted">{t('deploymentDetail.details.versionId')}</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">{d.versionId}</td>
                </tr>
                <tr className="border-b border-enterprise-border last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-enterprise-muted">{t('deploymentDetail.details.gpuTypeCount')}</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    {d.gpuType} × {d.gpuCount}
                  </td>
                </tr>
                <tr className="border-b border-enterprise-border last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-enterprise-muted">{t('deploymentDetail.details.tensorPipeline')}</th>
                  <td className="px-3 py-2 font-mono text-xs">
                    TP:{d.tensorParallelSize ?? '—'} PP:{d.pipelineParallelSize ?? '—'}
                  </td>
                </tr>
                <tr className="border-b border-enterprise-border last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-enterprise-muted">{t('deploymentDetail.details.idleTimeout')}</th>
                  <td className="px-3 py-2 font-mono text-xs">{d.idleTimeoutSeconds}s</td>
                </tr>
                <tr className="border-b border-enterprise-border last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-enterprise-muted">{t('deploymentDetail.details.endpointUrl')}</th>
                  <td className="px-3 py-2 font-mono text-xs break-all">
                    {d.endpointUrl ? (
                      <a href={d.endpointUrl} target="_blank" rel="noreferrer" className="underline decoration-[#222225] underline-offset-4 hover:text-enterprise-text">
                        {d.endpointUrl}
                      </a>
                    ) : (
                      <span className="text-enterprise-muted">{t('deploymentDetail.details.availableWhenReady')}</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-enterprise-border last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-enterprise-muted">{t('deploymentDetail.details.createdAt')}</th>
                  <td className="px-3 py-2 font-mono text-xs">{formatDateTimeLocale(d.createdAt, locale)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {d.state === 'failed' && (
            <div className="mt-3">
              <div className="rounded-none border border-[#ef4444]/20 bg-[#ef4444]/10 p-4" role="alert">
                <p className="font-serif text-sm font-bold text-enterprise-danger">{t('deploymentDetail.failed.title')}</p>
                <p className="mt-1 text-xs leading-relaxed text-enterprise-danger">
                  {t('deploymentDetail.failed.desc')}{' '}
                  <span className="font-mono">failed</span>.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to={`/deployments?modelId=${encodeURIComponent(d.modelId)}&versionId=${encodeURIComponent(d.versionId)}`}
                    className="inline-flex h-8 items-center rounded-none bg-enterprise-indigo px-3 text-xs font-medium text-white shadow-none hover:bg-[#6366F1]/90"
                  >
                    {t('deploymentDetail.failed.createReplacement')}
                  </Link>
                  <Link
                    to="/deployments"
                    className="inline-flex h-8 items-center rounded-none border border-[#ef4444]/20 bg-enterprise-surface px-3 text-xs font-medium text-enterprise-danger hover:bg-[#ef4444]/10"
                  >
                    {t('deploymentDetail.backToDeploymentsBtn')}
                  </Link>
                </div>
              </div>
            </div>
          )}
          {d.state === 'cold_starting' && (
            <div className="mt-3">
              <div className="rounded-none border border-[#6366F1]/20 bg-[#6366F1]/10 p-3" role="status" aria-live="polite">
                <div className="flex items-center gap-2 text-xs font-medium text-enterprise-indigo">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-enterprise-indigo" aria-hidden="true" />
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
              className={`inline-flex h-8 items-center rounded-none px-3 text-xs font-medium ${['ready', 'idle'].includes(d.state) ? 'bg-enterprise-indigo text-white shadow-none hover:bg-[#6366F1]/90' : 'border border-enterprise-border bg-enterprise-surface text-enterprise-muted cursor-not-allowed opacity-50'}`}
            >
              {t('deploymentDetail.playground')}
            </Link>
            <button
              onClick={() => void q.refetch()}
              className="inline-flex h-8 items-center rounded-none border border-enterprise-border bg-enterprise-surface px-3 text-xs font-medium hover:bg-enterprise-raised"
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
            <span className={`inline-flex items-center gap-1.5 ${(POLLING_STATES as readonly string[]).includes(d.state) ? 'text-enterprise-indigo' : 'invisible'} motion-safe:transition-opacity motion-reduce:transition-none`} role="status">
              <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              {t('deploymentDetail.polling', { seconds: DEPLOYMENT_POLL_MS / 1000 })}
            </span>
            <span className="font-mono text-xs text-enterprise-muted">{t('deploymentDetail.progress.stateVia', { state: d.state })}</span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium tracking-wide text-enterprise-muted">{t('deploymentDetail.progress.mainFlow')}</div>
            <BlueprintGrid className="gap-px bg-enterprise-border rounded-none overflow-hidden" cols={2}>
              {MAIN_FLOW.map((s, idx) => {
                const n = String(idx + 1).padStart(2, '0')
                const active = activeState === s
                return (
                  <NumberedRow
                    key={s}
                    num={n}
                    title={s}
                    description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s } as never)}
                    className={active ? 'bg-[#6366F1]/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                  >
                    <span className="mt-1 inline-flex">
                      <Badge variant={stateBadge(s) as never} className={active ? 'ring-1 ring-[#6366F1]/20' : '' + ' font-mono text-xs'}>{s}</Badge>
                    </span>
                  </NumberedRow>
                )
              })}
            </BlueprintGrid>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium tracking-wide text-enterprise-muted">{t('deploymentDetail.progress.idleBranch')}</div>
            <BlueprintGrid className="gap-px bg-enterprise-border rounded-none overflow-hidden" cols={2}>
              {IDLE_BRANCH.map((s, idx) => {
                const n = String(MAIN_FLOW.length + idx + 1).padStart(2, '0')
                const active = activeState === s
                return (
                  <NumberedRow
                    key={s}
                    num={n}
                    title={s}
                    description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s } as never)}
                    className={active ? 'bg-[#6366F1]/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                  >
                    <span className="mt-1 inline-flex">
                      <Badge variant={stateBadge(s) as never} className="font-mono text-xs">{s}</Badge>
                    </span>
                  </NumberedRow>
                )
              })}
              {AUX_STATES.map((s, idx) => {
                const n = String(MAIN_FLOW.length + IDLE_BRANCH.length + idx + 1).padStart(2, '0')
                const active = activeState === s
                return (
                  <NumberedRow
                    key={s}
                    num={n}
                    title={s}
                    description={t(`deployments.stateDescriptions.${s}`, { defaultValue: s } as never)}
                    className={active ? 'bg-[#6366F1]/10 focus-visible:ring-enterprise-indigo' : 'focus-visible:ring-enterprise-indigo'}
                  >
                    <span className="mt-1 inline-flex">
                      <Badge variant={stateBadge(s) as never} className="font-mono text-xs">{s}</Badge>
                    </span>
                  </NumberedRow>
                )
              })}
            </BlueprintGrid>
            <p className="font-mono text-xs text-enterprise-muted">{t('deploymentDetail.progress.autoScaleHint')}</p>
          </div>
        </CardContent>
      </Card>

      <JsonViewer data={d} title={t('deploymentDetail.rawPayload')} defaultCollapsed variant="reference" collapsedLabel={t('deploymentDetail.rawPayloadCollapsed')} />
    </div>
  )
}
