import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { handleTablistKeyDown } from '@/lib/tablist'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError } from '@/lib/api'
import { useOrgQuery } from '@/lib/queries'
import { observabilityKeys, fetchObservabilityUsage, type UsageBreakdown } from '@/lib/resources/observability'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { fetchTrainingJobs, trainingKeys } from '@/lib/resources/training'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/input'
import { DateField } from '@/components/ui/date-field'
import { Badge, stateColorHex } from '@/components/ui/badge'
import { defaultRange, toDateInput } from '@/lib/utils'
import { StatusDistributionChart } from '@/components/charts/StatusDistributionChart'
import { formatDateLocale } from '@/lib/unwrap'
import { CopyableId } from '@/components/CopyableId'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { PieChart } from 'lucide-react'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { PageHeader } from '@/components/PageHeader'
import { formatCount, formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import { InspectSection } from './observability/InspectSection'
import type { Deployment, TrainingJob } from '@/types/api'

const NO_DEPLOYMENTS: Deployment[] = []
const NO_JOBS: TrainingJob[] = []

export function Observability() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const orgGuard = useOrgGuard({ titleKey: 'observability.noOrgTitle', descKey: 'observability.noOrgDesc', secondaryTo: '/deployments', secondaryLabelKey: 'observability.viewDeployments' })
  const [searchParams, setSearchParams] = useSearchParams()

  const defaultR = useMemo(() => defaultRange(), [])
  const committedFrom = searchParams.get('from') ?? defaultR.from
  const committedTo = searchParams.get('to') ?? defaultR.to
  const OBS_TABS = ['overview', 'inspect'] as const
  const rawObsTab = searchParams.get('tab')
  const activeObsTab = (OBS_TABS as readonly string[]).includes(rawObsTab ?? '') ? (rawObsTab as (typeof OBS_TABS)[number]) : 'overview'
  const tabRefs = useRef<Partial<Record<(typeof OBS_TABS)[number], HTMLButtonElement | null>>>({})

  const [fromDraft, setFromDraft] = useState(committedFrom)
  const [toDraft, setToDraft] = useState(committedTo)

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is an external system; an effect is the documented way to sync it
    setFromDraft(searchParams.get('from') ?? defaultR.from)
    setToDraft(searchParams.get('to') ?? defaultR.to)
  }, [searchParams, defaultR.from, defaultR.to])

  const updateParams = (patch: Record<string, string | null | undefined>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '') next.delete(k)
      else next.set(k, v)
    }
    setSearchParams(next)
  }

  const handleUsageFetch = () => {
    if (fromDraft && toDraft && fromDraft > toDraft) return
    updateParams({ from: fromDraft, to: toDraft })
  }

  const usageRangeInvalid = Boolean(fromDraft && toDraft && fromDraft > toDraft)

  const [todayIso] = useState(() => toDateInput(new Date().toISOString()))
  const presetActive = (days: number): boolean => {
    if (!fromDraft || !toDraft) return false
    if (days === 0) return fromDraft === todayIso && toDraft === todayIso
    const toDate = new Date(`${toDraft}T00:00:00Z`)
    if (Number.isNaN(toDate.getTime())) return false
    return fromDraft === toDateInput(new Date(toDate.getTime() - days * 864e5).toISOString())
  }

  const handleObsPreset = (days: number) => {
    // oxlint-disable-next-line react/purity -- the preset window is computed on click, never during render
    const t = toDateInput(new Date().toISOString())
    // oxlint-disable-next-line react/purity -- the preset window is computed on click, never during render
    const f = days === 0 ? t : toDateInput(new Date(Date.now() - days * 864e5).toISOString())
    setFromDraft(f)
    setToDraft(t)
    updateParams({ from: f, to: t })
  }


  const usage = useOrgQuery(
    observabilityKeys.usage(committedFrom, committedTo),
    (orgId) => fetchObservabilityUsage(orgId, committedFrom || undefined, committedTo || undefined),
  )


  const recentDeployments = useOrgQuery(
    deploymentsKeys.recent,
    (orgId) => fetchDeployments(orgId, { limit: 10 }),
  )

  const recentJobs = useOrgQuery(
    trainingKeys.recent,
    (orgId) => fetchTrainingJobs(orgId, { limit: 10 }),
  )

  const deploymentOptions: Deployment[] = recentDeployments.data?.deployments ?? NO_DEPLOYMENTS
  const jobOptions: TrainingJob[] = recentJobs.data?.jobs ?? NO_JOBS


  const deploymentDist = useMemo(() => {
    const map: Record<string, number> = {}
    for (const d of deploymentOptions) {
      map[d.state] = (map[d.state] ?? 0) + 1
    }
    return Object.entries(map).map(([label, count]) => ({ label, count }))
  }, [deploymentOptions])

  const jobDist = useMemo(() => {
    const map: Record<string, number> = {}
    for (const j of jobOptions) {
      map[j.state] = (map[j.state] ?? 0) + 1
    }
    return Object.entries(map).map(([label, count]) => ({ label, count }))
  }, [jobOptions])

  const advancedGranted = usage.data?.advancedAccess.granted

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="observability.title" descriptionKey="observability.description" />
        </div>
        {orgGuard.node}
      </BlueprintShell>
    )
  }

  const renderUsageBody = () => {
    if (usage.isLoading) return <ListSkeleton count={3} />
    if (usage.isError) return <ListError message={formatApiError(usage.error, String(usage.error))} onRetry={() => void usage.refetch()} />
    const u = usage.data?.usage
    if (!u || u.storage.value === 0)
      return (
        <EmptyState
          illustration="generic"
          title={t('observability.noUsageInRange')}
          description={t('observability.tryWiderDateRange')}
        />
      )
    const bd: UsageBreakdown = u.storage
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-px bg-enterprise-border border border-enterprise-border">
          <div className="bg-enterprise-surface p-3">
            <div className="text-xs tabular-nums tracking-wide text-enterprise-subtle">{t('billing.storageLabel')}</div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-enterprise-text" title={String(bd.value)}>
              {formatPrice(bd.value, { locale })}
            </div>
            <div className="mt-1 font-mono text-xs tabular-nums text-enterprise-subtle">
              {t('billing.currencyCny')} · {bd.aggregation} · {bd.source}
            </div>
            <div className="mt-1 font-mono text-xs tabular-nums text-enterprise-subtle">
              {formatDateLocale(bd.periodStart, locale)} – {formatDateLocale(bd.periodEnd, locale)}
            </div>
          </div>
        </div>
      </div>
    )
  }


  return (
    <BlueprintShell>
      <div className="space-y-0">
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader
          titleKey="observability.title"
          descriptionKey="observability.headerDescription"
        />
      </div>

      <div
        className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4 py-2.5"
        role="tablist"
        aria-label={t('observability.tabs.aria')}
        onKeyDown={(e) => handleTablistKeyDown(e, OBS_TABS, activeObsTab, (tab) => updateParams({ tab }), tabRefs)}
      >
        {OBS_TABS.map((tab) => (
          <button
            key={tab}
            ref={(el) => { tabRefs.current[tab] = el }}
            id={`obs-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={activeObsTab === tab}
            aria-controls={`obs-panel-${tab}`}
            tabIndex={activeObsTab === tab ? 0 : -1}
            onClick={() => updateParams({ tab })}
            className={`inline-flex min-h-9 items-center rounded-full border px-3.5 text-xs font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${activeObsTab === tab ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'}`}
          >
            {t(`observability.tabs.${tab}`)}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="obs-panel-overview" aria-labelledby="obs-tab-overview" hidden={activeObsTab !== 'overview'}>
      <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="obs-from" className="text-xs tabular-nums font-medium">{t('observability.from')}</Label>
            <DateField
              id="obs-from"
              value={fromDraft}
              onChange={(e) => setFromDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleUsageFetch()
              }}
              className="w-40"
              inputClassName="h-8 font-mono text-xs tabular-nums"
              pickerLabel={`${t('observability.from')} · ${t('common.datePicker')}`}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="obs-to" className="text-xs tabular-nums font-medium">{t('observability.to')}</Label>
            <DateField
              id="obs-to"
              value={toDraft}
              onChange={(e) => setToDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleUsageFetch()
              }}
              className="w-40"
              inputClassName="h-8 font-mono text-xs tabular-nums"
              pickerLabel={`${t('observability.to')} · ${t('common.datePicker')}`}
            />
          </div>
          <Button
            size="sm"
            type="button"
            aria-label={t('observability.fetchUsageAria')}
            loading={usage.isFetching || usage.isPending}
            disabled={usageRangeInvalid}
            onClick={handleUsageFetch}
            className="shrink-0 text-xs tabular-nums"
          >
            {usage.isFetching || usage.isPending ? t('observability.fetching') : t('observability.fetch')}
          </Button>
        </div>
        <div className="mt-3 inline-flex max-w-full flex-wrap gap-1 rounded-full border border-enterprise-border bg-enterprise-raised p-1" role="group" aria-label={t('observability.datePresets')}>
          {([
            { days: 0, label: t('observability.today') },
            { days: 7, label: t('observability.sevenDays') },
            { days: 30, label: t('observability.thirtyDays') },
          ] as const).map(({ days, label }) => {
            const active = presetActive(days)
            return (
              <button
                key={days}
                type="button"
                aria-pressed={active}
                onClick={() => handleObsPreset(days)}
                className={`rounded-full px-3 py-1 text-xs tabular-nums transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${active ? 'bg-enterprise-indigo text-white hover:bg-enterprise-strong' : 'text-enterprise-muted hover:text-enterprise-text'}`}
              >
                {label}
              </button>
            )
          })}
        </div>
        {usageRangeInvalid ? (
          <p className="mt-2 text-xs tabular-nums text-enterprise-danger">{t('observability.startNotAfterEnd')}</p>
        ) : (
          <p className="mt-2 text-xs tabular-nums text-enterprise-muted">{t('observability.dateRangeApplies')}</p>
        )}
      </div>

      <BlueprintGrid cols={1} className="gap-px bg-enterprise-border border-0 border-b border-enterprise-border">
        <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 flex items-center gap-2">
            <PieChart className="h-4 w-4 text-enterprise-muted" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-enterprise-text">{t('observability.statusDistribution')}</h2>
            <span className="text-xs tabular-nums text-enterprise-muted">{t('observability.groupedSubtitle')}</span>
          </div>
          <div className="p-4">
            {recentDeployments.isLoading || recentJobs.isLoading ? (
              <div className="grid gap-4">
                <Skeleton className="h-[180px]" />
              </div>
            ) : recentDeployments.isError || recentJobs.isError ? (
              <ListError
                message={formatApiError(recentDeployments.error ?? recentJobs.error, t('common.failed'))}
                onRetry={() => {
                  if (recentDeployments.isError) void recentDeployments.refetch()
                  if (recentJobs.isError) void recentJobs.refetch()
                }}
              />
            ) : deploymentDist.length === 0 && jobDist.length === 0 ? (
              <StatusDistributionChart data={[]} emptyText={t('observability.noDeploymentsOrJobs')} title={t('observability.statusDistribution')} />
            ) : (
              <div className="grid gap-4">
                <StatusDistributionChart
                  data={deploymentDist}
                  title={t('observability.deploymentsTitle')}
                  emptyText={t('observability.noDeploymentsYet')}
                  ariaLabel={t('observability.deploymentsStates', { count: formatCount(deploymentDist.length, locale) })}
                  getColor={(label) => stateColorHex(label)}
                  stateDomain="deployment"
                />
                <StatusDistributionChart
                  data={jobDist}
                  title={t('observability.trainingJobsTitle')}
                  emptyText={t('observability.noTrainingJobsYet')}
                  ariaLabel={t('observability.trainingStates', { count: formatCount(jobDist.length, locale) })}
                  getColor={(label) => stateColorHex(label)}
                  stateDomain="training"
                />
              </div>
            )}
            <p className="mt-3 text-[13px] tabular-nums text-enterprise-muted">
              {t('observability.showingCounts', { deployments: deploymentOptions.length, jobs: jobOptions.length })}
            </p>
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      <BlueprintGrid className="border-0 border-b border-enterprise-border">
        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border pb-3 mb-3">
            <h2 className="text-sm font-semibold text-enterprise-text">{t('observability.usageTitle')}</h2>
            {advancedGranted !== undefined ? (
              <Badge variant={advancedGranted ? 'success' : 'warning'}>
                {advancedGranted ? t('observability.advancedGranted') : t('observability.advancedLimited')}
              </Badge>
            ) : null}
            <span className="text-xs tabular-nums text-enterprise-muted">{t('observability.aggregatedUsage')}</span>
          </div>
          <details className="mb-3 border border-enterprise-border bg-enterprise-raised px-3 py-2">
            <summary className="cursor-pointer text-xs tabular-nums text-enterprise-muted">{t('observability.apiDetails')}</summary>
            <div className="mt-2">
              <CopyableId label={t('observability.interface')} value="/observability/usage" />
            </div>
          </details>
          <div className="mt-3">
            {renderUsageBody()}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      </div>
      <div role="tabpanel" id="obs-panel-inspect" aria-labelledby="obs-tab-inspect" hidden={activeObsTab !== 'inspect'}>
        <InspectSection deploymentOptions={deploymentOptions} jobOptions={jobOptions} />
      </div>
      </div>
    </BlueprintShell>
  )
}
