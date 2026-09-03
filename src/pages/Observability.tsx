import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { ApiError, apiFetch } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, stateBadge, stateColorHex } from '@/components/ui/badge'
import { defaultRange, toDateInput } from '@/lib/utils'
import { JsonViewer } from '@/components/JsonViewer'
import { StatusDistributionChart } from '@/components/charts/StatusDistributionChart'
import { TimeSeriesChart } from '@/components/charts/TimeSeriesChart'
import { shortIdMiddle, formatDateTimeLocale } from '@/lib/unwrap'
import { CopyableId } from '@/components/CopyableId'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { PieChart, Activity, TrendingUp, Loader2 } from '@/components/ui/icon'
import { HealthProbe } from '@/components/HealthProbe'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard, TerminalCardDark } from '@/components/blueprint/TerminalCard'
import { PageHeader } from '@/components/PageHeader'
import { buildDailySeries, fmtCny } from '@/lib/billing'
import { formatCount } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import type { Deployment, TrainingJob } from '@/types/api'
import type { Locale } from '@/i18n/config'

function obsFormatTokensCompact(n: number, locale: Locale): string {
  if (!Number.isFinite(n)) return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return formatCount(n, locale)
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return `${error.code ?? `http.${error.status}`}: ${error.message}`
  if (error instanceof Error) return error.message
  return String(error)
}

function getAdvancedGranted(raw: unknown): boolean | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  const adv = r.advancedAccess as unknown
  if (adv && typeof adv === 'object') {
    const g = (adv as Record<string, unknown>).granted
    if (typeof g === 'boolean') return g
  }
  return undefined
}

function isEmptyData(data: unknown): boolean {
  if (data == null) return true
  if (Array.isArray(data)) return data.length === 0
  if (typeof data === 'object') {
    const r = data as Record<string, unknown>
    const keys = Object.keys(r)
    if (keys.length === 0) return true
    if (keys.length === 1) {
      const inner = r[keys[0] as string]
      if (inner == null) return true
      if (Array.isArray(inner)) return inner.length === 0
      if (typeof inner === 'object' && Object.keys(inner as object).length === 0) return true
    }
  }
  return false
}

// display-layer field label map — translated via t('observability.labels.*'), original key kept as title
function getObservabilityFieldLabelMap(t: (k: string, o?: unknown) => string): Record<string, string> {
  return {
    periodStart: t('observability.labels.periodStart'),
    periodEnd: t('observability.labels.periodEnd'),
    qty: t('observability.labels.qty'),
    costCny: t('observability.labels.costCny'),
    cost: t('observability.labels.cost'),
    deploymentId: t('observability.labels.deploymentId'),
    tokens: t('observability.labels.tokens'),
    records: t('observability.labels.records'),
    gpuSeconds: t('observability.labels.gpuSeconds'),
    gpu_seconds: t('observability.labels.gpuSeconds'),
    gpu: t('observability.labels.gpu'),
    totalCost: t('observability.labels.totalCost'),
    totalCostCny: t('observability.labels.totalCostCny'),
    totalCostCNY: t('observability.labels.totalCostCny'),
    totalTokens: t('observability.labels.totalTokens'),
    count: t('observability.labels.count'),
    value: t('observability.labels.value'),
    aggregation: t('observability.labels.aggregation'),
  }
}

function SummaryBar({ summary, keys }: { summary: string | null; keys: string }) {
  const { t } = useTranslation()
  if (!summary && !keys) return null
  return (
    <div className="flex flex-wrap items-center gap-2 border border-enterprise-border bg-enterprise-raised px-3 py-2 font-mono text-xs tabular-nums text-enterprise-text">
      <span className="font-semibold tabular-nums">{summary ?? '—'}</span>
      {keys ? (
        <span className="text-enterprise-muted">
          <span aria-hidden="true">·</span> {keys}
        </span>
      ) : null}
      <span className="ml-auto text-enterprise-muted">{t('observability.dataLabel')}</span>
    </div>
  )
}

function KeyValueGrid({ data }: { data: unknown }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const labelMap = getObservabilityFieldLabelMap(t)
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const entries = Object.entries(data as Record<string, unknown>).slice(0, 12)
  if (entries.length === 0) return null
  return (
    <div className="overflow-hidden border border-enterprise-border">
      <div className="grid grid-cols-1 divide-y divide-enterprise-border">
        {entries.map(([k, v]) => {
          let display: string
          let titleDisplay: string | undefined
          if (v == null) display = '—'
          else if (typeof v === 'number' && Number.isFinite(v)) {
            const lk = k.toLowerCase()
            if (lk.includes('cost')) {
              display = `${fmtCny(v, locale)} · ~${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v * 0.14)}`
              titleDisplay = String(v)
            } else if (lk.includes('token') || lk === 'qty' || lk.includes('qty')) {
              const compact = obsFormatTokensCompact(v, locale)
              display = compact
              titleDisplay = String(v)
            } else if (lk.includes('gpu')) {
              display = `${formatCount(v, locale)}s`
              titleDisplay = String(v)
            } else {
              display = String(v)
            }
          } else if (typeof v === 'string' || typeof v === 'boolean') display = String(v)
          else if (Array.isArray(v)) display = t('observability.recordsCount', { count: formatCount(v.length, locale) })
          else if (typeof v === 'object') {
            try {
              const s = String(v)
              if (s === '[object Object]') {
                const keys = Object.keys(v as object)
                const preview = keys.slice(0, 3).join(', ')
                display = keys.length ? `${preview}${keys.length > 3 ? '…' : ''} (${t('observability.keysCount', { count: formatCount(keys.length, locale) })})` : '{}'
              } else {
                display = s.length > 80 ? `${s.slice(0, 80)}…` : s
              }
            } catch {
              display = '[object]'
            }
          } else display = String(v)
          const effectiveTitle = titleDisplay ?? display
          const isLong = display.length > 60
          return (
            <div key={k} className="flex items-start justify-between gap-3 bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums hover:bg-enterprise-raised">
              <span className="shrink-0 font-mono font-medium tabular-nums text-enterprise-text" title={k}>
                {labelMap[k] ?? k}
              </span>
              <span
                className={`text-right font-mono tabular-nums text-enterprise-muted ${isLong ? 'break-all' : 'max-w-[60%] truncate'}`}
                title={effectiveTitle}
              >
                {display}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function DeploymentMeta({ data }: { data: unknown }) {
  const { locale } = useLocale()
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : null
  if (!d) return null
  const status = (d.state ?? d.status ?? d.lifecycleState) as string | undefined
  const createdAt = d.createdAt as string | undefined
  const name = d.name as string | undefined
  const id = (d.id ?? d.deploymentId) as string | undefined
  if (!status && !createdAt && !name && !id) return null
  return (
    <div className="flex flex-wrap items-center gap-2 border border-enterprise-border bg-enterprise-surface px-3 py-2 font-mono text-xs tabular-nums">
      {status ? <Badge variant={stateBadge(String(status))}>{String(status)}</Badge> : null}
      {name ? <span className="font-medium tabular-nums text-enterprise-text">{name}</span> : null}
      {id ? <span className="font-mono tabular-nums text-enterprise-muted">{shortIdMiddle(id)}</span> : null}
      {createdAt ? <span className="ml-auto font-mono tabular-nums text-enterprise-muted">{formatDateTimeLocale(createdAt, locale)}</span> : null}
    </div>
  )
}

function TrainingMeta({ data }: { data: unknown }) {
  const { locale } = useLocale()
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : null
  if (!d) return null
  const state = (d.state ?? d.status) as string | undefined
  const createdAt = d.createdAt as string | undefined
  const progressRaw =
    (d.progress as unknown) ??
    (d.percent as unknown) ??
    (d.progressPercent as unknown) ??
    (d.completion as unknown) ??
    (d.pct as unknown)
  let progress: number | null = null
  if (typeof progressRaw === 'number' && Number.isFinite(progressRaw)) {
    progress = progressRaw > 1 ? Math.min(100, progressRaw) : progressRaw * 100
  } else if (typeof progressRaw === 'string') {
    const n = Number(progressRaw.replace('%', ''))
    if (Number.isFinite(n)) progress = n > 1 ? Math.min(100, n) : n * 100
  }
  if (!state && progress == null && !createdAt) return null
  return (
    <div className="space-y-2 border border-enterprise-border bg-enterprise-surface px-3 py-2">
      <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
        {state ? <Badge variant={stateBadge(String(state))}>{String(state)}</Badge> : null}
        {progress != null ? (
          <span className="font-mono tabular-nums text-enterprise-muted">{progress.toFixed(progress >= 10 ? 0 : 1)}%</span>
        ) : null}
        {createdAt ? <span className="ml-auto font-mono tabular-nums text-enterprise-muted">{formatDateTimeLocale(createdAt, locale)}</span> : null}
      </div>
      {progress != null ? (
        <div className="h-1.5 w-full overflow-hidden bg-enterprise-border">
          <div className="h-full bg-enterprise-indigo transition-all" style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
        </div>
      ) : null}
    </div>
  )
}

function deriveSummary(data: unknown, t: (k: string, o?: unknown) => string, locale: Locale): { summary: string | null; keys: string; displayData: unknown } {
  const displayData = data
  let summary: string | null = null
  if (Array.isArray(displayData)) summary = t('observability.recordsCount', { count: formatCount(displayData.length, locale) })
  else if (displayData && typeof displayData === 'object') {
    const r = displayData as Record<string, unknown>
    const arrCandidates = ['usage', 'records', 'items', 'deployments', 'jobs', 'data', 'list'] as const
    let found: unknown[] | null = null
    for (const k of arrCandidates) {
      if (Array.isArray(r[k])) {
        found = r[k] as unknown[]
        break
      }
    }
    if (found) summary = t('observability.recordsCount', { count: formatCount(found.length, locale) })
    else if (Array.isArray(r.data)) summary = t('observability.recordsCount', { count: formatCount((r.data as unknown[]).length, locale) })
    else summary = t('observability.keysCount', { count: formatCount(Object.keys(r).length, locale) })
  }
  const keys =
    displayData && typeof displayData === 'object' ? Object.keys(displayData as object).slice(0, 4).join(', ') : ''
  return { summary, keys, displayData }
}

export function Observability() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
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

  const usage = useQuery({
    queryKey: ['observability-usage', activeOrgId, committedFrom, committedTo],
    queryFn: () =>
      apiFetch<unknown>('/observability/usage', {
        orgId: activeOrgId ?? undefined,
        params: {
          startDate: committedFrom ? new Date(committedFrom + 'T00:00:00Z').toISOString() : undefined,
          endDate: committedTo ? new Date(committedTo + 'T23:59:59.999Z').toISOString() : undefined,
        },
      }),
    enabled: !!activeOrgId,
  })

  const deployment = useQuery({
    queryKey: ['observability-deployment', activeOrgId, committedDeploymentId],
    queryFn: () =>
      apiFetch<unknown>(`/observability/deployments/${committedDeploymentId}`, {
        orgId: activeOrgId ?? undefined,
      }),
    enabled: !!activeOrgId && committedDeploymentId !== '',
  })

  const training = useQuery({
    queryKey: ['observability-training', activeOrgId, committedJobId],
    queryFn: () =>
      apiFetch<unknown>(`/observability/training/${committedJobId}`, {
        orgId: activeOrgId ?? undefined,
      }),
    enabled: !!activeOrgId && committedJobId !== '',
  })

  const recentDeployments = useQuery({
    queryKey: ['deployments-recent', activeOrgId],
    queryFn: () =>
      apiFetch<Deployment[]>('/deployments', {
        orgId: activeOrgId ?? undefined,
        params: { limit: 10 } as unknown as Record<string, string | number | undefined>,
      }),
    enabled: !!activeOrgId,
  })

  const recentJobs = useQuery({
    queryKey: ['training-recent', activeOrgId],
    queryFn: () => apiFetch<TrainingJob[]>('/training/jobs', { orgId: activeOrgId ?? undefined, params: { limit: 10 } as unknown as Record<string, string | number | undefined> }),
    enabled: !!activeOrgId,
  })

  const deploymentOptions = (recentDeployments.data as unknown as Deployment[] | undefined) ?? []
  const jobOptions = (recentJobs.data as unknown as TrainingJob[] | undefined) ?? []

  const filteredDeployments = useMemo(() => {
    const f = pickerFilter.toLowerCase().trim()
    if (!f) return deploymentOptions.slice(0, 10)
    return deploymentOptions
      .filter((d) => {
        const name = String((d as Record<string, unknown>).name ?? '').toLowerCase()
        const id = String((d as Record<string, unknown>).id ?? '').toLowerCase()
        const state = String((d as Record<string, unknown>).state ?? (d as Record<string, unknown>).status ?? '').toLowerCase()
        return name.includes(f) || id.includes(f) || state.includes(f)
      })
      .slice(0, 10)
  }, [deploymentOptions, pickerFilter])

  const filteredJobs = useMemo(() => {
    const f = pickerFilter.toLowerCase().trim()
    if (!f) return jobOptions.slice(0, 10)
    return jobOptions
      .filter((j) => {
        const name = String((j as Record<string, unknown>).name ?? (j as Record<string, unknown>).method ?? '').toLowerCase()
        const id = String((j as Record<string, unknown>).id ?? '').toLowerCase()
        const state = String((j as Record<string, unknown>).state ?? (j as Record<string, unknown>).status ?? '').toLowerCase()
        return name.includes(f) || id.includes(f) || state.includes(f)
      })
      .slice(0, 10)
  }, [jobOptions, pickerFilter])

  // status distribution aggregates
  const deploymentDist = useMemo(() => {
    const map: Record<string, number> = {}
    for (const d of deploymentOptions) {
      const k = String((d as Record<string, unknown>).state ?? (d as Record<string, unknown>).status ?? 'unknown')
      map[k] = (map[k] ?? 0) + 1
    }
    return Object.entries(map).map(([label, count]) => ({ label, count }))
  }, [deploymentOptions])

  const jobDist = useMemo(() => {
    const map: Record<string, number> = {}
    for (const j of jobOptions) {
      const k = String((j as Record<string, unknown>).state ?? (j as Record<string, unknown>).status ?? 'unknown')
      map[k] = (map[k] ?? 0) + 1
    }
    return Object.entries(map).map(([label, count]) => ({ label, count }))
  }, [jobOptions])

  const advancedGranted = getAdvancedGranted(usage.data)

  // build daily series for TimeSeriesChart from usage data (observability)
  const usageDaily = useMemo(() => buildDailySeries(usage.data, null, null), [usage.data])
  const usagePoints = useMemo(
    () => usageDaily.map((d) => ({ date: d.date, value: d.cost || d.tokens || d.requests })),
    [usageDaily],
  )

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <PageHeader titleKey="observability.title" descriptionKey="observability.description" />
        <div className="overflow-hidden border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
          <p className="font-mono text-sm font-medium text-enterprise-text">{t('observability.noOrgTitle')}</p>
          <p className="mt-1 font-mono text-xs tabular-nums leading-5 text-enterprise-muted">
            {t('observability.noOrgDesc')}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link
              to="/dashboard"
              className="inline-flex h-9 items-center justify-center bg-enterprise-indigo px-4 font-mono text-xs tabular-nums font-medium text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >{t('observability.goToDashboard')}</Link>
            <Link
              to="/deployments"
              className="inline-flex h-9 items-center justify-center border border-enterprise-border bg-enterprise-surface px-4 font-mono text-xs tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >{t('observability.viewDeployments')}</Link>
          </div>
        </div>
      </div>
    )
  }

  const renderUsageBody = () => {
    if (usage.isLoading) return <ListSkeleton count={3} />
    if (usage.isError) return <ListError message={errorMessage(usage.error)} onRetry={() => void usage.refetch()} />
    if (isEmptyData(usage.data))
      return (
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.noUsageInRange')}</p>
          <p className="mt-1 font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.tryWiderDateRange')}</p>
        </div>
      )
    const { summary, keys, displayData } = deriveSummary(usage.data, t, locale)
    const isArray = Array.isArray(displayData)
    const kvs = !isArray ? (displayData as Record<string, unknown>) : null
    return (
      <div className="space-y-3">
        <SummaryBar summary={summary} keys={keys} />
        {!isArray && kvs ? <KeyValueGrid data={kvs} /> : null}
        {isArray && (displayData as unknown[]).length > 0 ? (
          <div className="table-wrap overflow-hidden border border-enterprise-border">
            <div className="max-h-[28vh] overflow-auto">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead className="sticky top-0 bg-enterprise-surface text-enterprise-muted">
                  <tr className="border-b border-enterprise-border">
                    {(() => {
                      const labelMap = getObservabilityFieldLabelMap(t)
                      return Object.keys((displayData as unknown[])[0] as object)
                        .slice(0, 4)
                        .map((h) => (
                          <th key={h} title={h} className="px-3 py-2 font-mono text-xs tabular-nums font-medium">
                            {labelMap[h] ?? h}
                          </th>
                        ))
                    })()}
                  </tr>
                </thead>
                <tbody className="divide-y divide-enterprise-border bg-enterprise-surface">
                  {(displayData as unknown[])
                    .slice(0, 10)
                    .map((row, idx) => (
                      <tr key={idx} className="bg-enterprise-surface hover:bg-enterprise-raised">
                        {Object.entries(row as Record<string, unknown>)
                          .slice(0, 4)
                          .map(([k, v], i) => {
                            if (typeof v === 'number' && Number.isFinite(v)) {
                              const lk = k.toLowerCase()
                              let display: string
                              let titleVal = String(v)
                              if (lk.includes('cost')) {
                                display = fmtCny(v, locale)
                              } else if (lk.includes('token') || lk === 'qty' || lk.includes('qty')) {
                                display = obsFormatTokensCompact(v, locale)
                              } else {
                                display = String(v)
                              }
                              const isLong = display.length > 60
                              return (
                                <td
                                  key={i}
                                  className={`max-w-[28ch] px-3 py-2 font-mono text-xs tabular-nums text-enterprise-text ${isLong ? 'break-all' : 'truncate'}`}
                                  title={titleVal}
                                >
                                  <span title={titleVal} className={isLong ? 'break-all' : 'truncate'}>
                                    {display}
                                  </span>
                                </td>
                              )
                            }
                            const raw = String(v ?? '—')
                            const isLongPath =
                              raw.includes('s3://') ||
                              (raw.includes('manifest') && raw.includes('/')) ||
                              (raw.length > 48 && raw.includes('/') && (raw.match(/\//g)?.length ?? 0) >= 2)
                            return (
                              <td
                                key={i}
                                className="max-w-[28ch] truncate px-3 py-2 font-mono text-xs tabular-nums text-enterprise-text"
                                title={raw}
                              >
                                {isLongPath ? (
                                  <CopyableId value={raw} len={60} monoClassName="max-w-[28ch] truncate" className="max-w-[28ch]" />
                                ) : (
                                  <span className={raw.length > 60 ? 'break-all' : 'truncate'} title={raw}>
                                    {raw.slice(0, 80)}
                                  </span>
                                )}
                              </td>
                            )
                          })}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-enterprise-border px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA]/70">{t('observability.rawPayload')}</div>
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
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.enterDeploymentAndFetch')}</p>
          <p className="mt-1 font-mono text-xs tabular-nums text-enterprise-muted">
            {t('observability.findItOn')}{' '}
            <Link to="/deployments" className="font-medium underline hover:text-enterprise-text">
              {t('observability.deploymentsLink')}
            </Link>
          </p>
        </div>
      )
    }
    if (deployment.isLoading) return <ListSkeleton count={3} />
    if (deployment.isError) return <ListError message={errorMessage(deployment.error)} onRetry={() => void deployment.refetch()} />
    if (isEmptyData(deployment.data))
      return (
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.noDataForDeployment')}</p>
          <p className="mt-1 font-mono text-xs tabular-nums text-enterprise-muted">
            <Link to="/deployments" className="font-medium underline hover:text-enterprise-text">
              {t('observability.checkDeploymentsList')}
            </Link>
          </p>
        </div>
      )
    const { summary, keys, displayData } = deriveSummary(deployment.data, t, locale)
    return (
      <div className="space-y-3">
        <SummaryBar summary={summary} keys={keys} />
        <DeploymentMeta data={displayData} />
        <KeyValueGrid data={displayData} />
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-enterprise-border px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA]/70">{t('observability.rawPayload')}</div>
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
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.enterJobAndFetch')}</p>
          <p className="mt-1 font-mono text-xs tabular-nums text-enterprise-muted">
            {t('observability.findItOn')}{' '}
            <Link to="/training" className="font-medium underline hover:text-enterprise-text">
              {t('observability.trainingLink')}
            </Link>
          </p>
        </div>
      )
    }
    if (training.isLoading) return <ListSkeleton count={3} />
    if (training.isError) return <ListError message={errorMessage(training.error)} onRetry={() => void training.refetch()} />
    if (isEmptyData(training.data))
      return (
        <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.noDataForJob')}</p>
          <p className="mt-1 font-mono text-xs tabular-nums text-enterprise-muted">
            <Link to="/training" className="font-medium underline hover:text-enterprise-text">
              {t('observability.checkTrainingList')}
            </Link>
          </p>
        </div>
      )
    const { summary, keys, displayData } = deriveSummary(training.data, t, locale)
    return (
      <div className="space-y-3">
        <SummaryBar summary={summary} keys={keys} />
        <TrainingMeta data={displayData} />
        <KeyValueGrid data={displayData} />
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-enterprise-border px-3 py-2 font-mono text-xs tabular-nums text-[#FAFAFA]/70">{t('observability.rawPayload')}</div>
          <div className="p-2">
            <JsonViewer data={training.data} defaultCollapsed={true} maxHeight="320px" />
          </div>
        </TerminalCardDark>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        titleKey="observability.title"
        descriptionKey="observability.headerDescription"
        actions={
          <>
            <HealthProbe />
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.getReadyBadge')}</span>
          </>
        }
      />

      {/* Health 30s probe badge already above via HealthProbe; also show inline ready status */}
      <BlueprintGrid>
        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-enterprise-muted">
            <span className="h-2 w-2 rounded-full bg-enterprise-indigo motion-safe:animate-pulse" aria-hidden="true" />
            {t('observability.healthProbePrefix')} <code className="font-mono text-xs tabular-nums">GET /ready</code> {t('observability.healthProbeSuffix')}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* TimeSeriesChart + StatusDistributionChart each in p-0 cells with mono axes, no card shadow outside grid */}
      <BlueprintGrid cols={2} className="gap-px bg-enterprise-border">
        <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-enterprise-muted" aria-hidden="true" />
            <h2 className="font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-text">{t('observability.usageTrend')}</h2>
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.monoAxes')}</span>
          </div>
          <div className="p-4">
            <TimeSeriesChart
              data={usagePoints}
              metricLabel={t('observability.usageTitle')}
              valueFormatter={(v: number) => fmtCny(v, locale)}
              ariaLabel={t('observability.usageTrend')}
              emptyText={t('observability.noUsagePoints')}
            />
          </div>
        </BlueprintGridCell>
        <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 flex items-center gap-2">
            <PieChart className="h-4 w-4 text-enterprise-muted" aria-hidden="true" />
            <h2 className="font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-text">{t('observability.statusDistribution')}</h2>
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.monoAxes')}</span>
          </div>
          <div className="p-4">
            {recentDeployments.isLoading || recentJobs.isLoading ? (
              <div className="grid gap-4">
                <div className="h-[180px] bg-enterprise-border motion-safe:animate-pulse border border-enterprise-border" />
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
                />
                <StatusDistributionChart
                  data={jobDist}
                  title={t('observability.trainingJobsTitle')}
                  emptyText={t('observability.noTrainingJobsYet')}
                  ariaLabel={t('observability.trainingStates', { count: formatCount(jobDist.length, locale) })}
                  getColor={(label) => stateColorHex(label)}
                />
              </div>
            )}
            <p className="mt-3 font-mono text-[13px] tabular-nums text-enterprise-muted">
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
      <BlueprintGrid>
        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border pb-3 mb-3">
            <h2 className="font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-text">{t('observability.usageTitle')}</h2>
            {advancedGranted !== undefined ? (
              <Badge variant={advancedGranted ? 'success' : 'warning'}>
                {advancedGranted ? t('observability.advancedGranted') : t('observability.advancedLimited')}
              </Badge>
            ) : null}
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.aggregatedUsage')}</span>
          </div>
          <details className="mb-3 border border-enterprise-border bg-enterprise-raised px-3 py-2">
            <summary className="cursor-pointer font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.apiDetails')}</summary>
            <div className="mt-2">
              <CopyableId label={t('observability.interface')} value="/observability/usage" />
            </div>
          </details>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="obs-from" className="font-mono text-xs tabular-nums font-medium">{t('observability.from')}</Label>
              <Input
                id="obs-from"
                type="date"
                value={fromDraft}
                onChange={(e) => setFromDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleUsageFetch()
                }}
                className="w-40 font-mono text-xs tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="obs-to" className="font-mono text-xs tabular-nums font-medium">{t('observability.to')}</Label>
              <Input
                id="obs-to"
                type="date"
                value={toDraft}
                onChange={(e) => setToDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleUsageFetch()
                }}
                className="w-40 font-mono text-xs tabular-nums"
              />
            </div>
            <Button
              size="default"
              type="button"
              aria-label={t('observability.fetchUsageAria')}
              disabled={usageRangeInvalid || usage.isFetching || usage.isPending}
              aria-busy={usage.isFetching || usage.isPending || undefined}
              onClick={handleUsageFetch}
              className="shrink-0 font-mono text-xs tabular-nums"
            >
              {usage.isFetching || usage.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  {t('observability.fetching')}
                </>
              ): (t('observability.fetch'))}
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleObsPreset(0)}
              className="font-mono text-xs tabular-nums"
            >{t('observability.today')}</Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleObsPreset(7)}
              className="font-mono text-xs tabular-nums"
            >{t('observability.sevenDays')}</Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleObsPreset(30)}
              className="font-mono text-xs tabular-nums"
            >{t('observability.thirtyDays')}</Button>
          </div>
          {usageRangeInvalid ? (
            <p className="mt-2 font-mono text-xs tabular-nums text-enterprise-danger">{t('observability.startNotAfterEnd')}</p>
          ) : (
            <p className="mt-2 font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.dateRangeApplies')}</p>
          )}
          <div className="mt-3">
            {renderUsageBody()}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      <p className="font-mono text-xs tabular-nums text-enterprise-muted">
        {t('observability.usageIsDateScoped')} <span aria-hidden="true">·</span> {t('observability.deploymentTrainingIdScoped')}
      </p>

      <div className="space-y-1">
        <Label htmlFor="obs-picker-filter" className="font-mono text-xs tabular-nums font-medium">
          {t('observability.filterDeploymentsJobs')}
        </Label>
        <Input
          id="obs-picker-filter"
          placeholder={t('observability.filterByDeployment')}
          value={pickerFilter}
          onChange={(e) => setPickerFilter(e.target.value)}
          className="font-mono text-xs tabular-nums"
        />
      </div>

      <BlueprintGrid cols={2} className="gap-px bg-enterprise-border">
        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="mb-3 flex items-center gap-2 border-b border-enterprise-border pb-2">
            <h3 className="font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-text">{t('observability.deploymentTitle')}</h3>
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.queryDeploymentById')}</span>
          </div>
          <details className="mb-3 border border-enterprise-border bg-enterprise-raised px-3 py-2">
            <summary className="cursor-pointer font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.apiDetails')}</summary>
            <div className="mt-2">
              <CopyableId label={t('observability.interface')} value="/observability/deployments/:id" />
            </div>
          </details>
          {deploymentOptions.length > 0 ? (
            <div className="space-y-1 mb-3">
              <Label htmlFor="obs-deployment-picker" className="font-mono text-xs tabular-nums font-medium">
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
                    {shortIdMiddle(d.id)} · {d.name} · {d.state}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div className="space-y-1">
            <Label htmlFor="obs-deploymentId" className="font-mono text-xs tabular-nums font-medium">{t('observability.deploymentIdLabel')}</Label>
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
                disabled={!deploymentDraft.trim() || deployment.isFetching || deployment.isPending}
                aria-busy={deployment.isFetching || deployment.isPending || undefined}
                onClick={handleDeploymentFetch}
                className="shrink-0 font-mono text-xs tabular-nums"
              >
                {deployment.isFetching || deployment.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    {t('observability.fetching')}
                  </>
                ): (t('observability.fetch'))}
              </Button>
            </div>
          </div>
          <div className="mt-3">{renderDeploymentBody()}</div>
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="mb-3 flex items-center gap-2 border-b border-enterprise-border pb-2">
            <h3 className="font-mono text-xs tabular-nums font-medium tracking-wide text-enterprise-text">{t('observability.trainingTitle')}</h3>
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.queryTrainingByJob')}</span>
          </div>
          <details className="mb-3 border border-enterprise-border bg-enterprise-raised px-3 py-2">
            <summary className="cursor-pointer font-mono text-xs tabular-nums text-enterprise-muted">{t('observability.apiDetails')}</summary>
            <div className="mt-2">
              <CopyableId label={t('observability.interface')} value="/observability/training/:id" />
            </div>
          </details>
          {jobOptions.length > 0 ? (
            <div className="space-y-1 mb-3">
              <Label htmlFor="obs-job-picker" className="font-mono text-xs tabular-nums font-medium">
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
                    {shortIdMiddle(j.id)} · {j.method ?? 'job'} · {j.state}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div className="space-y-1">
            <Label htmlFor="obs-jobId" className="font-mono text-xs tabular-nums font-medium">{t('observability.trainingJobIdLabel')}</Label>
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
                disabled={!jobDraft.trim() || training.isFetching || training.isPending}
                aria-busy={training.isFetching || training.isPending || undefined}
                onClick={handleTrainingFetch}
                className="shrink-0 font-mono text-xs tabular-nums"
              >
                {training.isFetching || training.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    {t('observability.fetching')}
                  </>
                ): (t('observability.fetch'))}
              </Button>
            </div>
          </div>
          <div className="mt-3">{renderTrainingBody()}</div>
        </BlueprintGridCell>
      </BlueprintGrid>
    </div>
  )
}
