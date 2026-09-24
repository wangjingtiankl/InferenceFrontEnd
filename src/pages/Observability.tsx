import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgQuery } from '@/lib/queries'
import { observabilityKeys, fetchObservabilityUsage, fetchObservabilityDeployment, fetchObservabilityTraining, type UsageBreakdown } from '@/lib/resources/observability'
import { fetchDeployments, deploymentsKeys } from '@/lib/resources/deployments'
import { fetchTrainingJobs, trainingKeys } from '@/lib/resources/training'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, humanStateLabel, stateBadge, stateColorHex } from '@/components/ui/badge'
import { defaultRange, toDateInput } from '@/lib/utils'
import { JsonViewer } from '@/components/JsonViewer'
import { DetailList } from '@/components/DetailList'
import { StatusDistributionChart } from '@/components/charts/StatusDistributionChart'
import { shortIdMiddle, formatDateLocale, formatDateTimeLocale } from '@/lib/unwrap'
import { CopyableId } from '@/components/CopyableId'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { PieChart, Activity } from '@/components/ui/icon'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard, TerminalCardDark } from '@/components/blueprint/TerminalCard'
import { PageHeader } from '@/components/PageHeader'
import { formatCount, formatPrice } from '@/lib/format'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import type { Deployment, TrainingJob } from '@/types/api'

export function Observability() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId, orgs, loading: orgsLoading, error: orgsError, refresh: refreshOrgs, createOrg } = useOrg()
  const [newOrgName, setNewOrgName] = useState('')
  const [creatingOrg, setCreatingOrg] = useState(false)
  const [createOrgErr, setCreateOrgErr] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()

  const defaultR = useMemo(() => defaultRange(), [])
  const committedFrom = searchParams.get('from') ?? defaultR.from
  const committedTo = searchParams.get('to') ?? defaultR.to
  const committedDeploymentId = searchParams.get('deploymentId') ?? ''
  const committedJobId = searchParams.get('jobId') ?? ''

  const [fromDraft, setFromDraft] = useState(committedFrom)
  const [toDraft, setToDraft] = useState(committedTo)
  const [deploymentDraft, setDeploymentDraft] = useState(committedDeploymentId)
  const [jobDraft, setJobDraft] = useState(committedJobId)
  const [pickerFilter, setPickerFilter] = useState('')

  useEffect(() => {
    setFromDraft(searchParams.get('from') ?? defaultR.from)
    setToDraft(searchParams.get('to') ?? defaultR.to)
    setDeploymentDraft(searchParams.get('deploymentId') ?? '')
    setJobDraft(searchParams.get('jobId') ?? '')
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

  // 预设分段控件的选中态：与当前 from/to 草稿对齐（Billing 同一判定）
  const todayIso = toDateInput(new Date().toISOString())
  const presetActive = (days: number): boolean => {
    if (!fromDraft || !toDraft) return false
    if (days === 0) return fromDraft === todayIso && toDraft === todayIso
    const toDate = new Date(`${toDraft}T00:00:00Z`)
    if (Number.isNaN(toDate.getTime())) return false
    return fromDraft === toDateInput(new Date(toDate.getTime() - days * 864e5).toISOString())
  }

  const handleObsPreset = (days: number) => {
    const t = toDateInput(new Date().toISOString())
    const f = days === 0 ? t : toDateInput(new Date(Date.now() - days * 864e5).toISOString())
    setFromDraft(f)
    setToDraft(t)
    updateParams({ from: f, to: t })
  }

  const handleDeploymentFetch = () => {
    const trimmed = deploymentDraft.trim()
    updateParams({ deploymentId: trimmed || null })
  }

  const handleTrainingFetch = () => {
    const trimmed = jobDraft.trim()
    updateParams({ jobId: trimmed || null })
  }

  const usage = useOrgQuery(
    observabilityKeys.usage(committedFrom, committedTo),
    (orgId) => fetchObservabilityUsage(orgId, committedFrom || undefined, committedTo || undefined),
  )

  const deployment = useOrgQuery(
    observabilityKeys.deployment(committedDeploymentId),
    (orgId) => fetchObservabilityDeployment(orgId, committedDeploymentId),
    { enabled: committedDeploymentId !== '' },
  )

  const training = useOrgQuery(
    observabilityKeys.training(committedJobId),
    (orgId) => fetchObservabilityTraining(orgId, committedJobId),
    { enabled: committedJobId !== '' },
  )

  const recentDeployments = useOrgQuery(
    deploymentsKeys.recent,
    (orgId) => fetchDeployments(orgId, { limit: 10 }),
  )

  const recentJobs = useOrgQuery(
    trainingKeys.recent,
    (orgId) => fetchTrainingJobs(orgId, { limit: 10 }),
  )

  const deploymentOptions: Deployment[] = recentDeployments.data ?? []
  const jobOptions: TrainingJob[] = recentJobs.data ?? []

  const filteredDeployments = useMemo(() => {
    const f = pickerFilter.toLowerCase().trim()
    if (!f) return deploymentOptions.slice(0, 10)
    return deploymentOptions
      .filter((d) => d.name.toLowerCase().includes(f) || d.id.toLowerCase().includes(f) || d.state.toLowerCase().includes(f))
      .slice(0, 10)
  }, [deploymentOptions, pickerFilter])

  const filteredJobs = useMemo(() => {
    const f = pickerFilter.toLowerCase().trim()
    if (!f) return jobOptions.slice(0, 10)
    return jobOptions
      .filter((j) => j.method.toLowerCase().includes(f) || j.id.toLowerCase().includes(f) || j.state.toLowerCase().includes(f))
      .slice(0, 10)
  }, [jobOptions, pickerFilter])

  // status distribution aggregates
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

  if (!activeOrgId) {
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="observability.title" descriptionKey="observability.description" />
        </div>
        <EmptyState
          illustration="generic"
          title={t('observability.noOrgTitle')}
          description={t('observability.noOrgDesc')}
          action={
            orgsLoading ? (
              <Skeleton className="h-9 w-40" />
            ) : orgsError ? (
              <ListError message={orgsError} onRetry={() => void refreshOrgs()} className="w-full max-w-md" />
            ) : orgs.length ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  // 与 Deployments/Models 同一约定：广播给 Layout 展开创建组织表单；
                  // 监听者缺席时退回 focus + showPicker 兜底（仅当确有可选组织）
                  window.dispatchEvent(new CustomEvent('togence:open-org-picker'))
                  window.scrollTo({ top: 0, behavior: motionSafeScrollBehavior() })
                  const sel = document.querySelector('header select')
                  if (sel instanceof HTMLSelectElement) {
                    sel.focus()
                    try { sel.showPicker() } catch { /* picker unavailable — focus still applied */ }
                  }
                }}
                className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none"
              >
                {t('common.selectOrg')}
              </Button>
            ) : (
              <form
                className="flex flex-wrap items-center justify-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault()
                  const name = newOrgName.trim()
                  if (!name) return
                  setCreateOrgErr(null)
                  setCreatingOrg(true)
                  try {
                    await createOrg(name)
                  } catch (err) {
                    setCreateOrgErr(formatApiError(err, t('common.createOrgFailed')))
                  } finally {
                    setCreatingOrg(false)
                  }
                }}
              >
                <Input
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder={t('layout.newOrgPlaceholder')}
                  aria-label={t('layout.newOrgNameAria')}
                  className="h-9 w-48 text-xs"
                />
                <Button type="submit" size="sm" loading={creatingOrg} disabled={!newOrgName.trim()}>
                  {t('layout.newOrg')}
                </Button>
                {createOrgErr ? (
                  <p role="alert" className="w-full text-xs text-enterprise-danger">{createOrgErr}</p>
                ) : null}
              </form>
            )
          }
          secondaryAction={
            <Link
              to="/deployments"
              className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >{t('observability.viewDeployments')}</Link>
          }
        />
      </BlueprintShell>
    )
  }

  const renderUsageBody = () => {
    if (usage.isLoading) return <ListSkeleton count={3} />
    if (usage.isError) return <ListError message={formatApiError(usage.error, String(usage.error))} onRetry={() => void usage.refetch()} />
    const u = usage.data?.usage
    if (!u || (u.inference.value === 0 && u.training.value === 0 && u.storage.value === 0))
      return (
        <EmptyState
          illustration="generic"
          title={t('observability.noUsageInRange')}
          description={t('observability.tryWiderDateRange')}
        />
      )
    const breakdowns: { label: string; bd: UsageBreakdown }[] = [
      { label: t('billing.inferenceLabel'), bd: u.inference },
      { label: t('billing.trainingLabel'), bd: u.training },
      { label: t('billing.storageLabel'), bd: u.storage },
    ]
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-px bg-enterprise-border border border-enterprise-border">
          {breakdowns.map(({ label, bd }) => (
            <div key={label} className="bg-enterprise-surface p-3">
              <div className="text-xs tabular-nums tracking-wide text-enterprise-subtle">{label}</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-enterprise-text" title={String(bd.value)}>
                {bd.unit === 'cny' ? formatPrice(bd.value, { locale }) : `${formatCount(Math.round(bd.value), locale)}s`}
              </div>
              <div className="mt-1 font-mono text-xs tabular-nums text-enterprise-subtle">
                {bd.unit === 'cny' ? t('billing.currencyCny') : 'GPU·s'} · {bd.aggregation} · {bd.source}
              </div>
              <div className="mt-1 font-mono text-xs tabular-nums text-enterprise-subtle">
                {formatDateLocale(bd.periodStart, locale)} – {formatDateLocale(bd.periodEnd, locale)}
              </div>
            </div>
          ))}
        </div>
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-enterprise-border px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA]/70">{t('common.rawPayload')}</div>
          <div className="p-2">
            <JsonViewer data={usage.data} defaultCollapsed={true} maxHeight="320px" />
          </div>
        </TerminalCardDark>
      </div>
    )
  }

  const renderDeploymentBody = () => {
    if (committedDeploymentId === '') {
      return (
        <EmptyState
          illustration="deployments"
          title={t('observability.enterDeploymentAndFetch')}
          description={t('observability.findItOn')}
          action={
            <Link to="/deployments" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {t('observability.deploymentsLink')}
            </Link>
          }
        />
      )
    }
    if (deployment.isLoading) return <ListSkeleton count={3} />
    if (deployment.isError) return <ListError message={formatApiError(deployment.error, String(deployment.error))} onRetry={() => void deployment.refetch()} />
    const d = deployment.data
    if (!d)
      return (
        <EmptyState
          illustration="deployments"
          title={t('observability.noDataForDeployment')}
          action={
            <Link to="/deployments" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {t('observability.checkDeploymentsList')}
            </Link>
          }
        />
      )
    const depState = humanStateLabel(d.state, { t, domain: 'deployment' })
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 border border-enterprise-border bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums">
          <Badge variant={stateBadge(d.state)} title={depState.hint ? `${depState.label} · ${depState.hint}` : d.state}>{depState.label}</Badge>
          <Badge variant="outline">{t(`observability.health.${d.health}`, { defaultValue: d.health })}</Badge>
          <span className="font-medium tabular-nums text-enterprise-text">{d.name}</span>
          <CopyableId id={d.deploymentId} len={8} monoClassName="tabular-nums" />
          <span className="ml-auto font-mono tabular-nums text-enterprise-muted">{formatDateTimeLocale(d.updatedAt, locale)}</span>
        </div>
        <DetailList
          items={[
            { key: 'gpu', label: <span className="font-sans">{t('observability.fields.gpuTypeCount')}</span>, value: `${d.gpuType} ×${d.gpuCount}` },
            { key: 'endpoint', label: <span className="font-sans">{t('observability.fields.endpointUrl')}</span>, value: d.endpointUrl ?? '—' },
            { key: 'modelId', label: <span className="font-sans">{t('observability.fields.modelId')}</span>, value: <CopyableId id={d.modelId} len={12} /> },
            { key: 'versionId', label: <span className="font-sans">{t('observability.fields.versionId')}</span>, value: <CopyableId id={d.versionId} len={12} /> },
            { key: 'parallel', label: <span className="font-sans">{t('observability.fields.parallel')}</span>, value: `TP:${d.tensorParallelSize} PP:${d.pipelineParallelSize}` },
            { key: 'idle', label: <span className="font-sans">{t('observability.fields.idleTimeout')}</span>, value: `${d.idleTimeoutSeconds}s` },
            { key: 'createdAt', label: <span className="font-sans">{t('observability.fields.createdAt')}</span>, value: formatDateTimeLocale(d.createdAt, locale) },
          ]}
        />
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-enterprise-border px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA]/70">{t('common.rawPayload')}</div>
          <div className="p-2">
            <JsonViewer data={deployment.data} defaultCollapsed={true} maxHeight="320px" />
          </div>
        </TerminalCardDark>
      </div>
    )
  }

  const renderTrainingBody = () => {
    if (committedJobId === '') {
      return (
        <EmptyState
          illustration="training"
          title={t('observability.enterJobAndFetch')}
          description={t('observability.findItOn')}
          action={
            <Link to="/training" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {t('observability.trainingLink')}
            </Link>
          }
        />
      )
    }
    if (training.isLoading) return <ListSkeleton count={3} />
    if (training.isError) return <ListError message={formatApiError(training.error, String(training.error))} onRetry={() => void training.refetch()} />
    const j = training.data?.job
    if (!j)
      return (
        <EmptyState
          illustration="training"
          title={t('observability.noDataForJob')}
          action={
            <Link to="/training" className="inline-flex min-h-9 items-center rounded-full border border-enterprise-border bg-enterprise-surface px-4 text-xs font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {t('observability.checkTrainingList')}
            </Link>
          }
        />
      )
    const jobState = humanStateLabel(j.state, { t, domain: 'training' })
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 border border-enterprise-border bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums">
          <Badge variant={stateBadge(j.state, 'training')} title={jobState.hint ? `${jobState.label} · ${jobState.hint}` : j.state}>{jobState.label}</Badge>
          <CopyableId id={j.jobId} len={8} monoClassName="tabular-nums" />
          <span className="ml-auto font-mono tabular-nums text-enterprise-muted">{formatDateTimeLocale(j.updatedAt, locale)}</span>
        </div>
        <DetailList
          items={[
            { key: 'method', label: <span className="font-sans">{t('observability.fields.method')}</span>, value: j.method },
            { key: 'gpu', label: <span className="font-sans">{t('observability.fields.gpuTypeCount')}</span>, value: `${j.gpuType} ×${j.gpuCount}` },
            { key: 'datasetId', label: <span className="font-sans">{t('observability.fields.datasetId')}</span>, value: <CopyableId id={j.datasetId} len={12} /> },
            { key: 'outputVersionId', label: <span className="font-sans">{t('observability.fields.outputVersionId')}</span>, value: j.outputVersionId ? <CopyableId id={j.outputVersionId} len={12} /> : '—' },
            { key: 'elapsed', label: <span className="font-sans">{t('observability.fields.elapsed')}</span>, value: `${formatCount(Math.round(j.progress.elapsedSeconds), locale)}s` },
            { key: 'error', label: <span className="font-sans">{t('observability.fields.error')}</span>, value: j.error ?? '—' },
            { key: 'createdAt', label: <span className="font-sans">{t('observability.fields.createdAt')}</span>, value: formatDateTimeLocale(j.createdAt, locale) },
          ]}
        />
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-enterprise-border px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA]/70">{t('common.rawPayload')}</div>
          <div className="p-2">
            <JsonViewer data={training.data} defaultCollapsed={true} maxHeight="320px" />
          </div>
        </TerminalCardDark>
      </div>
    )
  }

  return (
    <BlueprintShell>
      <div className="space-y-0">
      {/* 全局健康探针由 Layout 顶栏 HealthProbe 承担 —— 页内不再重复渲染 */}
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader
          titleKey="observability.title"
          descriptionKey="observability.headerDescription"
        />
      </div>

      {/* filter strip — committed usage date range + presets */}
      <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="obs-from" className="text-xs tabular-nums font-medium">{t('observability.from')}</Label>
            <Input
              id="obs-from"
              type="date"
              value={fromDraft}
              onChange={(e) => setFromDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleUsageFetch()
              }}
              className="h-8 w-40 font-mono text-xs tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="obs-to" className="text-xs tabular-nums font-medium">{t('observability.to')}</Label>
            <Input
              id="obs-to"
              type="date"
              value={toDraft}
              onChange={(e) => setToDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleUsageFetch()
              }}
              className="h-8 w-40 font-mono text-xs tabular-nums"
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
        {/* 日期预设分段控件 — 与全站分段控件一致：pill 容器 + aria-pressed + 选中态 */}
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

      {/* StatusDistributionChart — live aggregate from the typed deployment/job lists */}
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

      {/* Status distribution — fallback for grouped (ensures GroupedStatusDistribution still covered) */}
      <TerminalCard title={t('observability.groupedTitle')} subtitle={t('observability.groupedSubtitle')} padded={false} className="hidden">
        <div className="p-4">
          <PieChart className="h-4 w-4 text-enterprise-muted" aria-hidden="true" />
          <Activity className="h-3.5 w-3.5 text-enterprise-muted" aria-hidden="true" />
        </div>
      </TerminalCard>

      {/* Usage — blueprint cell */}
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

      <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-3 space-y-3">
        <p className="text-xs tabular-nums text-enterprise-muted">
          {t('observability.usageIsDateScoped')} <span aria-hidden="true">·</span> {t('observability.deploymentTrainingIdScoped')}
        </p>
        <div className="space-y-1">
          <Label htmlFor="obs-picker-filter" className="text-xs tabular-nums font-medium">
            {t('observability.filterDeploymentsJobs')}
          </Label>
          <Input
            id="obs-picker-filter"
            placeholder={t('observability.filterByDeployment')}
            value={pickerFilter}
            onChange={(e) => setPickerFilter(e.target.value)}
            className="h-8 font-mono text-xs tabular-nums"
          />
        </div>
      </div>

      <BlueprintGrid cols={2} className="gap-px bg-enterprise-border border-0">
        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="mb-3 flex items-center gap-2 border-b border-enterprise-border pb-2">
            <h3 className="text-sm font-semibold text-enterprise-text">{t('observability.deploymentTitle')}</h3>
            <span className="text-xs tabular-nums text-enterprise-muted">{t('observability.queryDeploymentById')}</span>
          </div>
          <details className="mb-3 border border-enterprise-border bg-enterprise-raised px-3 py-2">
            <summary className="cursor-pointer text-xs tabular-nums text-enterprise-muted">{t('observability.apiDetails')}</summary>
            <div className="mt-2">
              <CopyableId label={t('observability.interface')} value="/observability/deployments/:id" />
            </div>
          </details>
          {deploymentOptions.length > 0 ? (
            <div className="space-y-1 mb-3">
              <Label htmlFor="obs-deployment-picker" className="text-xs tabular-nums font-medium">
                {t('observability.recentDeployments')}
              </Label>
              <Select
                id="obs-deployment-picker"
                value={deploymentDraft}
                onChange={(e) => {
                  const v = e.target.value
                  setDeploymentDraft(v)
                  if (v) {
                    const next = new URLSearchParams(searchParams)
                    next.set('deploymentId', v)
                    setSearchParams(next)
                  }
                }}
                className="font-mono text-xs tabular-nums"
              >
                <option value="">{t('observability.pickRecent')}</option>
                {filteredDeployments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {shortIdMiddle(d.id)} · {d.name} · {humanStateLabel(d.state, { t, domain: 'deployment' }).label}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div className="space-y-1">
            <Label htmlFor="obs-deploymentId" className="text-xs tabular-nums font-medium">{t('observability.deploymentIdLabel')}</Label>
            <div className="flex gap-2">
              <Input
                id="obs-deploymentId"
                placeholder={t('observability.deploymentIdPlaceholder')}
                value={deploymentDraft}
                onChange={(e) => setDeploymentDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleDeploymentFetch()
                }}
                className="font-mono text-xs tabular-nums"
                aria-label={t('observability.deploymentIdLabel')}
              />
              <Button
                size="default"
                variant="outline"
                type="button"
                aria-label={t('observability.fetchDeploymentAria')}
                loading={deployment.isFetching || deployment.isPending}
                disabled={!deploymentDraft.trim()}
                onClick={handleDeploymentFetch}
                className="shrink-0 text-xs tabular-nums"
              >
                {deployment.isFetching || deployment.isPending ? t('observability.fetching') : t('observability.fetch')}
              </Button>
            </div>
          </div>
          <div className="mt-3">{renderDeploymentBody()}</div>
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="mb-3 flex items-center gap-2 border-b border-enterprise-border pb-2">
            <h3 className="text-sm font-semibold text-enterprise-text">{t('observability.trainingTitle')}</h3>
            <span className="text-xs tabular-nums text-enterprise-muted">{t('observability.queryTrainingByJob')}</span>
          </div>
          <details className="mb-3 border border-enterprise-border bg-enterprise-raised px-3 py-2">
            <summary className="cursor-pointer text-xs tabular-nums text-enterprise-muted">{t('observability.apiDetails')}</summary>
            <div className="mt-2">
              <CopyableId label={t('observability.interface')} value="/observability/training/:id" />
            </div>
          </details>
          {jobOptions.length > 0 ? (
            <div className="space-y-1 mb-3">
              <Label htmlFor="obs-job-picker" className="text-xs tabular-nums font-medium">
                {t('observability.recentJobs')}
              </Label>
              <Select
                id="obs-job-picker"
                value={jobDraft}
                onChange={(e) => {
                  const v = e.target.value
                  setJobDraft(v)
                  if (v) {
                    const next = new URLSearchParams(searchParams)
                    next.set('jobId', v)
                    setSearchParams(next)
                  }
                }}
                className="font-mono text-xs tabular-nums"
              >
                <option value="">{t('observability.pickRecent')}</option>
                {filteredJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {shortIdMiddle(j.id)} · {j.method ?? 'job'} · {humanStateLabel(j.state, { t, domain: 'training' }).label}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div className="space-y-1">
            <Label htmlFor="obs-jobId" className="text-xs tabular-nums font-medium">{t('observability.trainingJobIdLabel')}</Label>
            <div className="flex gap-2">
              <Input
                id="obs-jobId"
                placeholder={t('observability.trainingJobIdPlaceholder')}
                value={jobDraft}
                onChange={(e) => setJobDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleTrainingFetch()
                }}
                className="font-mono text-xs tabular-nums"
                aria-label={t('observability.trainingJobIdLabel')}
              />
              <Button
                size="default"
                variant="outline"
                type="button"
                aria-label={t('observability.fetchTrainingAria')}
                loading={training.isFetching || training.isPending}
                disabled={!jobDraft.trim()}
                onClick={handleTrainingFetch}
                className="shrink-0 text-xs tabular-nums"
              >
                {training.isFetching || training.isPending ? t('observability.fetching') : t('observability.fetch')}
              </Button>
            </div>
          </div>
          <div className="mt-3">{renderTrainingBody()}</div>
        </BlueprintGridCell>
      </BlueprintGrid>
      </div>
    </BlueprintShell>
  )
}
