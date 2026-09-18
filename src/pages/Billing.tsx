import { useState, useMemo, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { formatApiError, ApiError, GatewayApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { toDateInput } from '@/lib/utils'
import { buildDailySeries, fmtCny, formatCurrencyPair, type DailyPoint } from '@/lib/billing'
import { useCountUp } from '@/lib/use-count-up'
import { getBillingRollup, usageWindow, fetchInferenceUsage, fetchTrainingUsage, fetchStorageUsage, fetchTrainingEstimate, fetchSubscription, createCheckoutSession, cancelSubscription, fetchInferenceLines, fetchEvalCharges, ALIPAY_PROVIDER, PRO_MONTHLY_PRICE_ID, billingKeys } from '@/lib/resources/billing'
import { invoicesKeys, fetchInvoices, requestInvoice, type Invoice, type InvoiceStatus, type InvoiceTitleType } from '@/lib/resources/invoices'
import { gpuKeys, fetchGpuCatalogEntries } from '@/lib/resources/gpu'
import { JsonViewer } from '@/components/JsonViewer'
import { TimeSeriesChart } from '@/components/charts/TimeSeriesChart'
import { BarChart3, TrendingUp, Loader2 } from '@/components/ui/icon'
import { Calendar, ReceiptText } from 'lucide-react'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard, TerminalCardDark } from '@/components/blueprint/TerminalCard'
import { PricingRow } from '@/components/blueprint/PricingRow'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState } from '@/components/ui/empty-state'
import { useTranslation } from 'react-i18next'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { formatDateLocale, formatDateTimeLocale } from '@/lib/unwrap'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Badge, stateBadge } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import type { Locale } from '@/i18n/config'
import type { EvalRunCharge, InferenceBillingLine } from '@/types/api'

function formatSummary(data: unknown, locale: Locale, t: (k: string, o?: unknown) => string): string | null {
  const rollup = getBillingRollup(data)
  if (rollup) {
    const parts: string[] = []
    if (rollup.cost != null) parts.push(fmtCny(rollup.cost, locale))
    if (rollup.tokens != null) parts.push(t('billing.tokensCount', { count: formatCount(rollup.tokens, locale) }))
    if (rollup.records != null) parts.push(t('billing.recordsCount', { count: formatCount(rollup.records, locale) }))
    return parts.join(' · ')
  }
  if (!data || typeof data !== 'object') return null
  const obj = data as Record<string, unknown>
  if (Array.isArray(obj.usage)) return t('billing.formatSummary.records', { count: formatCount(obj.usage.length, locale) })
  if (Array.isArray(obj.items)) return t('billing.formatSummary.items', { count: formatCount(obj.items.length, locale) })
  if (Array.isArray(obj.data)) return t('billing.formatSummary.entries', { count: formatCount((obj.data as unknown[]).length, locale) })
  const keys = Object.keys(obj)
  if (keys.length === 0) return t('billing.emptyObject')
  return keys.slice(0, 4).join(', ')
}

function UsageBlock({
  query,
  emptyLabel,
}: {
  query: { data: unknown; isLoading: boolean; isFetching?: boolean; isError: boolean; error: unknown; refetch?: () => void }
  emptyLabel: string
}) {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
  const usdFmt = useMemo(() => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }), [])
  if (query.isLoading) return <ListSkeleton count={3} />
  if (query.isError) {
    const msg = query.error instanceof Error ? query.error.message : t('billing.failedToLoad')
    return <ListError message={msg} onRetry={query.refetch} />
  }
  if (query.data !== undefined && query.data !== null) {
    const isEmptyArray = Array.isArray(query.data) && query.data.length === 0
    const isEmptyObj =
      typeof query.data === 'object' &&
      !Array.isArray(query.data) &&
      Object.keys(query.data as object).length === 0
    const nested = query.data as Record<string, unknown>
    const nestedEmpty =
      nested &&
      typeof nested === 'object' &&
      ((Array.isArray(nested.usage) && (nested.usage as unknown[]).length === 0) ||
        (Array.isArray(nested.items) && (nested.items as unknown[]).length === 0) ||
        (Array.isArray(nested.data) && (nested.data as unknown[]).length === 0))

    if (isEmptyArray || isEmptyObj || nestedEmpty) {
      return (
        <EmptyState illustration="generic" title={emptyLabel} description={t('billing.tryWiderDateRange')} />
      )
    }
    const rollup = getBillingRollup(query.data)
    const hasDeploymentCost = (() => {
      const keywords = ['deploy', 'gpu', 'inference']
      const deepHas = (v: unknown, depth = 0): boolean => {
        if (depth > 4 || v == null) return false
        if (typeof v !== 'object') return false
        const obj = v as Record<string, unknown>
        for (const k of Object.keys(obj)) {
          const low = k.toLowerCase()
          if (keywords.some((kw) => low.includes(kw))) return true
          const val = obj[k]
          if (val != null && typeof val === 'object' && deepHas(val, depth + 1)) return true
        }
        if (Array.isArray(v)) {
          for (const item of v as unknown[]) if (deepHas(item as unknown, depth + 1)) return true
        }
        return false
      }
      try {
        return deepHas(query.data)
      } catch {
        return false
      }
    })()
    const formatTokensCompact = (n: number): string => {
      if (!Number.isFinite(n)) return '—'
      if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
      if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
      return formatCount(n, locale)
    }
    if (rollup) {
      const costMain =
        rollup.cost != null
          ? `${cnyFmt.format(rollup.cost)} · ~${usdFmt.format(rollup.cost * 0.14)}`
          : '—'
      const costPair = rollup.cost != null ? formatCurrencyPair(rollup.cost, locale) : '—'
      const tokensMain = rollup.tokens != null ? formatTokensCompact(rollup.tokens) : '—'
      const tokensFull = rollup.tokens != null ? formatCount(rollup.tokens, locale) : '—'
      const recordsMain = rollup.records != null ? formatCount(rollup.records, locale) : '—'
      return (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-px bg-enterprise-border border border-enterprise-border">
            <div className="bg-enterprise-surface p-3">
              <div className="font-mono text-sm tabular-nums tracking-wide text-enterprise-subtle">{t('billing.cost')}</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-enterprise-text">{costMain}</div>
              <div className="mt-1 font-mono text-sm tabular-nums text-enterprise-subtle">{costPair}</div>
            </div>
            <div className="bg-enterprise-surface p-3">
              <div className="font-mono text-sm tabular-nums tracking-wide text-enterprise-subtle">{t('billing.tokensLabel')}</div>
              <div
                className="mt-1 font-mono text-sm font-semibold tabular-nums text-enterprise-text"
                title={rollup.tokens != null ? String(rollup.tokens) : undefined}
              >
                {tokensMain}
              </div>
              <div className="mt-1 font-mono text-sm tabular-nums text-enterprise-subtle">{t('billing.tokensWithCount', { count: tokensFull })}</div>
            </div>
            <div className="bg-enterprise-surface p-3">
              <div className="font-mono text-sm tabular-nums tracking-wide text-enterprise-subtle">{t('billing.records')}</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-enterprise-text">{recordsMain}</div>
              <div className="mt-1 font-mono text-sm tabular-nums text-enterprise-subtle">{t('billing.recordsSuffix')}</div>
            </div>
          </div>
          <p className="font-mono text-sm tabular-nums text-enterprise-subtle">
            {t('billing.billingCurrency', { footnote: t('billing.priceFootnote') })}
          </p>
          {hasDeploymentCost ? (
            <Link
              to="/observability"
              className="inline-flex font-mono text-sm tabular-nums text-enterprise-indigo hover:text-[#818cf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('billing.viewByDeployment')}
            </Link>
          ) : null}
          <TerminalCardDark className="p-0 overflow-hidden">
            <div className="border-b border-enterprise-border px-3 py-2 font-mono text-sm tabular-nums text-[#FAFAFA]/70">{t('common.rawPayload')}</div>
            <div className="p-2">
              <JsonViewer data={query.data} defaultCollapsed={true} maxHeight="320px" />
            </div>
          </TerminalCardDark>
        </div>
      )
    }
    // rollup null but data is object — human MetricGrid with mapped keys
    if (typeof query.data === 'object' && !Array.isArray(query.data)) {
      const obj = query.data as Record<string, unknown>
      const entries = Object.entries(obj).slice(0, 12)
      if (entries.length > 0) {
        // display-layer field label map — Chinese labels with original key kept as muted title
        const labelMap: Record<string, string> = {
          periodStart: t('common.labels.periodStart'),
          periodEnd: t('common.labels.periodEnd'),
          qty: t('common.labels.qty'),
          costCny: t('common.labels.costCny'),
          deploymentId: t('common.labels.deploymentId'),
          cost: t('common.labels.cost'),
          totalCost: t('common.labels.totalCost'),
          totalCostCny: t('common.labels.totalCostCny'),
          tokens: t('common.labels.tokens'),
          totalTokens: t('common.labels.totalTokens'),
          records: t('common.labels.records'),
          count: t('common.labels.count'),
          gpuSeconds: t('common.labels.gpuSeconds'),
          gpu: t('common.labels.gpu'),
        }
        const formatVal = (k: string, v: unknown): string => {
          if (v == null) return '—'
          if (typeof v === 'number' && Number.isFinite(v)) {
            const lk = k.toLowerCase()
            if (lk.includes('cost')) return `${cnyFmt.format(v)} · ~${usdFmt.format(v * 0.14)}`
            if (lk.includes('token')) return formatTokensCompact(v)
            if (lk.includes('gpu')) return `${formatCount(v, locale)}s`
            return formatCount(v, locale)
          }
          if (typeof v === 'string' || typeof v === 'boolean') return String(v)
          if (Array.isArray(v)) return t('billing.itemsCount', { count: formatCount(v.length, locale) })
          try {
            const s = String(v)
            if (s === '[object Object]') {
              const keys = Object.keys(v as object)
              return keys.length ? t('billing.keysCount', { count: formatCount(keys.length, locale) }) : '{}'
            }
            return s.length > 80 ? `${s.slice(0, 80)}…` : s
          } catch {
            return '[object]'
          }
        }
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-px bg-enterprise-border border border-enterprise-border">
              {entries.map(([k, v]) => {
                const label = labelMap[k] ?? labelMap[k.toLowerCase()] ?? k
                const rawStr = typeof v === 'string' ? v : ''
                const isLongPath = rawStr.length > 28 && (rawStr.includes('s3://') || rawStr.includes('/') || rawStr.includes('manifest'))
                return (
                  <div key={k} className="bg-enterprise-surface p-3">
                    <div className="font-mono text-sm tabular-nums tracking-wide text-enterprise-subtle" title={k}>
                      {label}
                    </div>
                    {isLongPath ? (
                      <div className="mt-1 max-w-[28ch] truncate" title={rawStr}>
                        <CopyableId value={rawStr} len={60} monoClassName="max-w-[28ch] truncate font-mono text-sm font-semibold tabular-nums" className="max-w-[28ch]" />
                      </div>
                    ) : (
                      <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-enterprise-text truncate" title={String(v ?? '')}>
                        {formatVal(k, v)}
                      </div>
                    )}
                    <div className="mt-1 font-mono text-sm tabular-nums text-enterprise-subtle">{k}</div>
                  </div>
                )
              })}
            </div>
            <p className="font-mono text-sm tabular-nums text-enterprise-subtle">
              {t('billing.billingCurrency', { footnote: t('billing.priceFootnote') })}
            </p>
            {hasDeploymentCost ? (
              <Link
                to="/observability"
                className="inline-flex font-mono text-sm tabular-nums text-enterprise-indigo hover:text-[#818cf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('billing.viewByDeployment')}
              </Link>
            ) : null}
            <TerminalCardDark className="p-0 overflow-hidden">
              <div className="border-b border-enterprise-border px-3 py-2 font-mono text-sm tabular-nums text-[#FAFAFA]/70">{t('common.rawPayload')}</div>
              <div className="p-2">
                <JsonViewer data={query.data} defaultCollapsed={true} maxHeight="320px" />
              </div>
            </TerminalCardDark>
          </div>
        )
      }
    }
    const summary = formatSummary(query.data, locale, t)
    return (
      <div className="space-y-2">
        {summary ? (
          <div className="border border-enterprise-border bg-enterprise-raised px-3 py-2 font-mono text-sm tabular-nums text-enterprise-muted">
            {summary} <span aria-hidden="true">·</span> {t('billing.inRangeSuffix')}
          </div>
        ) : null}
        <p className="font-mono text-sm tabular-nums text-enterprise-subtle">
          {t('billing.billingCurrency', { footnote: t('billing.priceFootnote') })}
        </p>
        {hasDeploymentCost ? (
          <Link
            to="/observability"
            className="inline-flex font-mono text-sm tabular-nums text-enterprise-indigo hover:text-[#818cf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {t('billing.viewByDeployment')}
          </Link>
        ) : null}
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-enterprise-border px-3 py-2 font-mono text-sm tabular-nums text-[#FAFAFA]/70">{t('common.rawPayload')}</div>
          <div className="p-2">
            <JsonViewer data={query.data} defaultCollapsed={true} maxHeight="320px" />
          </div>
        </TerminalCardDark>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center justify-center gap-2 border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
      <BarChart3 className="h-6 w-6 text-enterprise-muted" aria-hidden="true" />
      <p className="font-mono text-sm tabular-nums text-enterprise-muted">{emptyLabel}</p>
      <p className="font-mono text-sm text-enterprise-subtle">{t('billing.tryWiderDateRange')}</p>
    </div>
  )
}

// Count-up 金额/合计 — hook 住在叶子组件里，Billing 主体（有早退分支）零 hook 改动。
// 金额走 precision:2，配合 tabular-nums 逐帧不抖宽；日期区间切换时从当前显示值平滑过渡。
function AnimatedCny({ value, className }: { value: number; className?: string }) {
  const { locale } = useLocale()
  const cnyFmt = useMemo(
    () => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }),
    [locale],
  )
  const display = useCountUp(value, { precision: 2 })
  return <span className={className}>{cnyFmt.format(display)}</span>
}

function InRangeTotals({ series }: { series: DailyPoint[] }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const cnyFmt = useMemo(
    () => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }),
    [locale],
  )
  const cost = useCountUp(series.reduce((s, d) => s + d.cost, 0), { precision: 2 })
  const tokens = useCountUp(series.reduce((s, d) => s + d.tokens, 0))
  const requests = useCountUp(series.reduce((s, d) => s + d.requests, 0))
  return (
    <>
      {t('billing.inRangeTotals', { cost: cnyFmt.format(cost), tokens: formatCount(tokens, locale), requests: formatCount(requests, locale) })} {t('billing.inRangeSuffix')}
    </>
  )
}

export function Billing() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
  const usdFmt = useMemo(() => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }), [])
  const { activeOrgId } = useOrg()
  const weekAgoIso = toDateInput(new Date(Date.now() - 7 * 864e5).toISOString())
  const todayIso = toDateInput(new Date().toISOString())
  const [from, setFrom] = useState(() => weekAgoIso)
  const [to, setTo] = useState(() => todayIso)
  const [range, setRange] = useState(() => ({ from: weekAgoIso, to: todayIso }))
  const [dateError, setDateError] = useState<string | null>(null)
  const [lastFetchedAt, setLastFetchedAt] = useState<Date | null>(null)
  const [metric, setMetric] = useState<'cost' | 'tokens' | 'requests'>('cost')
  function isInvalidRange(a: string, b: string): boolean {
    if (!a || !b) return true
    const da = new Date(a)
    const db = new Date(b)
    if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return true
    return da > db
  }
  const isRangeInvalid = isInvalidRange(from, to)
  const isSevenActive = (() => {
    if (!from || !to) return false
    const toDate = new Date(`${to}T00:00:00Z`)
    if (Number.isNaN(toDate.getTime())) return false
    const expectedFrom = toDateInput(new Date(toDate.getTime() - 7 * 864e5).toISOString())
    return from === expectedFrom
  })()
  const isThirtyActive = (() => {
    if (!from || !to) return false
    const toDate = new Date(`${to}T00:00:00Z`)
    if (Number.isNaN(toDate.getTime())) return false
    const expectedFrom = toDateInput(new Date(toDate.getTime() - 30 * 864e5).toISOString())
    return from === expectedFrom
  })()

  // Builder key forms: the date-range params come after the org slot in these
  // legacy keys, so the org id must not be re-appended at the end.
  const inference = useOrgQuery(
    billingKeys.inference(range.from, range.to),
    (orgId) => {
      if (!range.from || !range.to) throw new Error(t('billing.selectBothDates'))
      const { startDate, endDate } = usageWindow(range.from, range.to)
      return fetchInferenceUsage(orgId, startDate, endDate)
    },
    { enabled: !!range.from && !!range.to },
  )

  const training = useOrgQuery(
    billingKeys.training(range.from, range.to),
    (orgId) => {
      if (!range.from || !range.to) throw new Error(t('billing.selectBothDates'))
      const { startDate, endDate } = usageWindow(range.from, range.to)
      return fetchTrainingUsage(orgId, startDate, endDate)
    },
    { enabled: !!range.from && !!range.to },
  )

  const storage = useOrgQuery(
    billingKeys.storage(range.from, range.to),
    (orgId) => {
      if (!range.from || !range.to) throw new Error(t('billing.selectBothDates'))
      const { startDate, endDate } = usageWindow(range.from, range.to)
      return fetchStorageUsage(orgId, startDate, endDate)
    },
    { enabled: !!range.from && !!range.to },
  )

  const isFetching = !!inference.isFetching || !!training.isFetching || !!storage.isFetching

  const inferenceRollup = getBillingRollup(inference.data)
  const trainingRollup = getBillingRollup(training.data)
  const storageRollup = getBillingRollup(storage.data)
  const totalCost = (inferenceRollup?.cost ?? 0) + (trainingRollup?.cost ?? 0) + (storageRollup?.cost ?? 0)
  const totalTokens = (inferenceRollup?.tokens ?? 0) + (trainingRollup?.tokens ?? 0) + (storageRollup?.tokens ?? 0)
  const hasAnyData = inference.data != null || training.data != null || storage.data != null
  const rollupReady = !inference.isLoading && !training.isLoading && !storage.isLoading

  const dailySeries = useMemo(
    () => buildDailySeries(inference.data, training.data, storage.data),
    [inference.data, training.data, storage.data],
  )

  const chartPoints = useMemo(() => {
    return dailySeries.map((d) => ({
      date: d.date,
      value: metric === 'cost' ? d.cost : metric === 'tokens' ? d.tokens : d.requests,
    }))
  }, [dailySeries, metric])

  const metricFormatter = useMemo(() => {
    if (metric === 'cost') return (v: number) => cnyFmt.format(v)
    if (metric === 'tokens') return (v: number) => formatCount(Math.round(v), locale)
    return (v: number) => formatCount(Math.round(v), locale)
  }, [metric, cnyFmt, locale])

  const metricLabel = metric === 'cost' ? t('billing.costLabelWithCurrency') : metric === 'tokens' ? t('billing.tokensLabel') : t('billing.requestsLabel')

  const handleFetch = () => {
    if (!from || !to) {
      setDateError(t('billing.selectBothDates'))
      return
    }
    if (isInvalidRange(from, to)) {
      setDateError(t('billing.fromBeforeTo'))
      return
    }
    setDateError(null)
    setRange({ from, to })
    setLastFetchedAt(new Date())
  }

  const handlePreset = (days: number) => {
    const toVal = toDateInput(new Date().toISOString())
    const f = toDateInput(new Date(Date.now() - days * 864e5).toISOString())
    setFrom(f)
    setTo(toVal)
    if (isInvalidRange(f, toVal)) {
      setDateError(t('billing.fromBeforeTo'))
      return
    }
    setDateError(null)
    setRange({ from: f, to: toVal })
    setLastFetchedAt(new Date())
  }

  const handleCopyTotal = async () => {
    const text = `${cnyFmt.format(totalCost)} ${t('billing.currencyCny')} · ${formatDateLocale(range.from, locale)} – ${formatDateLocale(range.to, locale)}`
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // ignore
    }
  }

  if (!activeOrgId)
    return (
      <div className="space-y-6">
        <PageHeader titleKey="billing.title" descriptionKey="billing.description" />
        <div className="overflow-hidden border border-dashed border-enterprise-border bg-enterprise-bg p-8 text-center">
          <p className="font-mono text-sm tabular-nums text-enterprise-muted">{t('billing.noOrgDescription')}</p>
          <div className="mt-4 flex justify-center">
            <Link
              to="/dashboard"
              className="inline-flex h-8 items-center justify-center border border-enterprise-border bg-enterprise-surface px-3 font-mono text-sm tabular-nums font-medium text-enterprise-text hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('billing.goToDashboard')}
            </Link>
          </div>
        </div>
      </div>
    )

  const pricingTiers = [
    { title: t('billing.pricing.inference'), description: t('billing.pricing.inferenceDesc'), price: t('billing.pricing.inferencePrice'), period: t('billing.pricing.inferencePeriod'), badge: '¥' },
    { title: t('billing.pricing.training'), description: t('billing.pricing.trainingDesc'), price: t('billing.pricing.trainingPrice'), period: t('billing.pricing.trainingPeriod'), badge: 'GPU' },
    { title: t('billing.pricing.storage'), description: t('billing.pricing.storageDesc'), price: t('billing.pricing.storagePrice'), period: t('billing.pricing.storagePeriod'), badge: 'GB' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        titleKey="billing.title"
        descriptionKey="billing.headerDescription"
        actions={
<form
          onSubmit={(e) => {
            e.preventDefault()
            handleFetch()
          }}
          className="flex min-w-0 flex-col gap-2"
        >
          <fieldset className="m-0 flex min-w-0 flex-wrap items-end gap-3 border-0 p-0">
            <legend className="sr-only">{t('billing.dateRangeLegend')}</legend>
            <div className="min-w-0 flex-1 space-y-1">
              <Label htmlFor="billing-from" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.fromDate')}</Label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-enterprise-muted" aria-hidden="true" />
                <Input
                  id="billing-from"
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="w-full min-w-[10rem] max-w-[10rem] flex-1 pl-8 font-mono text-sm tabular-nums"
                  aria-invalid={isRangeInvalid || !!dateError}
                />
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <Label htmlFor="billing-to" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.toDate')}</Label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-enterprise-muted" aria-hidden="true" />
                <Input
                  id="billing-to"
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="w-full min-w-[10rem] max-w-[10rem] flex-1 pl-8 font-mono text-sm tabular-nums"
                  aria-invalid={isRangeInvalid || !!dateError}
                />
              </div>
            </div>
            <div className="bg-enterprise-raised rounded-full p-1 flex gap-1">
              <button
                type="button"
                aria-pressed={isSevenActive}
                onClick={() => handlePreset(7)}
                className={`rounded-full px-3 py-1 font-mono text-sm tabular-nums transition-colors ${isSevenActive ? 'bg-enterprise-indigo text-white' : 'text-enterprise-muted hover:text-enterprise-text'}`}
              >
                {t('billing.last7Days')}
              </button>
              <button
                type="button"
                aria-pressed={isThirtyActive}
                onClick={() => handlePreset(30)}
                className={`rounded-full px-3 py-1 font-mono text-sm tabular-nums transition-colors ${isThirtyActive ? 'bg-enterprise-indigo text-white' : 'text-enterprise-muted hover:text-enterprise-text'}`}
              >
                {t('billing.last30Days')}
              </button>
            </div>
            <Button type="submit" size="default" disabled={isFetching || isRangeInvalid} aria-busy={isFetching || undefined} className="font-mono text-sm tabular-nums">
              {isFetching ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  {t('billing.fetching')}
                </>
              ) : (
                t('billing.fetch')
              )}
            </Button>
          </fieldset>
          {isRangeInvalid ? (
            <p role="alert" className="font-mono text-xs text-enterprise-danger">
              {t('billing.endAfterStart')}
            </p>
          ) : null}
        </form>
        }
      />
      {dateError ? (
        <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-sm tabular-nums text-enterprise-danger" role="alert">
          {dateError}
        </div>
      ) : null}
      {lastFetchedAt ? (
        <div className="font-mono text-[12px] tabular-nums text-enterprise-muted">
          {t('billing.updatedAt', { time: formatDateLocale(lastFetchedAt, locale) })}
        </div>
      ) : null}


      {/* Total strip — blueprint cell */}
      <BlueprintGrid>
        <BlueprintGridCell>
          <div className="flex flex-wrap items-baseline gap-4">
            <div className="flex flex-col gap-1">
              <AnimatedCny className="font-mono text-xl font-semibold tabular-nums text-enterprise-text" value={rollupReady && hasAnyData ? totalCost : 0} />
              <span className="font-mono text-sm tabular-nums text-enterprise-muted">
                {t('billing.currencyCny')} <span aria-hidden="true">·</span> {formatDateLocale(range.from, locale)} – {formatDateLocale(range.to, locale)}
                {!hasAnyData && rollupReady ? <span className="ml-2 font-mono text-sm tabular-nums text-enterprise-muted">{t('billing.noUsageYet')}</span> : null}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2 font-mono text-sm tabular-nums text-enterprise-muted">
              <span>{t('billing.inferenceLabel')} <AnimatedCny value={inferenceRollup?.cost ?? 0} /></span>
              <span aria-hidden="true">·</span>
              <span>{t('billing.trainingLabel')} <AnimatedCny value={trainingRollup?.cost ?? 0} /></span>
              <span aria-hidden="true">·</span>
              <span>{t('billing.storageLabel')} <AnimatedCny value={storageRollup?.cost ?? 0} /></span>
              {totalTokens > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{t('billing.tokensCount', { count: formatCount(totalTokens, locale) })}</span>
                </>
              ) : null}
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-3">
              {lastFetchedAt ? (
                <span className="font-mono text-sm tabular-nums text-enterprise-muted">
                  {t('billing.updatedAt', { time: formatDateLocale(lastFetchedAt, locale) })}
                </span>
              ) : null}
              <Button variant="outline" size="sm" onClick={handleCopyTotal} className="font-mono text-sm tabular-nums">
                {t('billing.copyTotal')}
              </Button>
            </div>
          </div>
          <p className="mt-3 font-mono text-sm tabular-nums text-enterprise-subtle">
            {t('billing.billingCurrency', { footnote: t('billing.priceFootnote') })}
          </p>
          {hasAnyData && (inferenceRollup?.cost != null || trainingRollup?.cost != null) ? (
            <Link
              to="/observability"
              className="mt-2 inline-flex font-mono text-sm tabular-nums text-enterprise-indigo hover:text-[#818cf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('billing.viewByDeployment')}
            </Link>
          ) : null}
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Daily time series — p-0 cell with TimeSeriesChart mono axes, no card shadow outside grid */}
      <BlueprintGrid>
        <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-enterprise-muted" aria-hidden="true" />
              <h2 className="font-mono text-xs font-medium tabular-nums tracking-wide text-enterprise-text">{t('billing.dailyOverview')}</h2>
            </div>
            <div className="flex items-center gap-1 border border-enterprise-border bg-enterprise-raised p-1" role="group" aria-label={t('billing.metricSwitch')}>
              {(['cost', 'tokens', 'requests'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={metric === m}
                  onClick={() => setMetric(m)}
                  className={
                    metric === m
                      ? 'bg-enterprise-indigo px-3 py-1 font-mono text-sm tabular-nums font-medium text-enterprise-text'
                      : 'px-3 py-1 font-mono text-sm tabular-nums font-medium text-enterprise-muted hover:bg-enterprise-surface hover:text-enterprise-text'
                  }
                >
                  {m === 'cost' ? t('billing.costLabel') : m === 'tokens' ? t('billing.tokensLabel') : t('billing.requestsLabel')}
                </button>
              ))}
            </div>
          </div>
          <div className="px-2 py-2 flex items-center gap-2 font-mono text-sm tabular-nums text-enterprise-muted">
            <TrendingUp className="h-3.5 w-3.5 text-enterprise-muted" aria-hidden="true" />
            <span>
              {t('billing.dailyRange', { metric: t(metric === 'cost' ? 'billing.costLabel' : metric === 'tokens' ? 'billing.tokensLabel' : 'billing.requestsLabel'), count: dailySeries.length, plural: locale === 'en' && dailySeries.length !== 1 ? 's' : '' })}{' '}
              {metric === 'cost'
                ? t('billing.metricSuffix.costCny')
                : metric === 'tokens'
                  ? t('billing.metricSuffix.tokensQty')
                  : t('billing.metricSuffix.requestCount')}
            </span>
          </div>
          <div className="p-4 bg-enterprise-surface">
            {(inference.isLoading || training.isLoading || storage.isLoading) &&
            dailySeries.length === 0 &&
            !inference.data &&
            !training.data &&
            !storage.data ? (
              <div className="space-y-2" aria-busy="true">
                <div className="h-[220px] bg-enterprise-border motion-safe:animate-pulse border border-enterprise-border" />
                <div className="h-4 w-40 bg-enterprise-border motion-safe:animate-pulse border border-enterprise-border" />
              </div>
            ) : (
              <TimeSeriesChart
                data={chartPoints}
                metricLabel={metricLabel}
                valueFormatter={metricFormatter}
                ariaLabel={t('billing.chartAria', { metricLabel, from: formatDateLocale(range.from, locale), to: formatDateLocale(range.to, locale), defaultValue: `Billing daily ${metricLabel} from ${formatDateLocale(range.from, locale)} to ${formatDateLocale(range.to, locale)}` }) as string}
                emptyText={t('billing.noUsageInRangeChart')}
              />
            )}
            {dailySeries.length > 0 ? (
              <p className="mt-3 font-mono text-[13px] tabular-nums leading-5 text-enterprise-muted">
                <InRangeTotals series={dailySeries} />
              </p>
            ) : null}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Daily rollups + pricing tiers as hover rows inside BlueprintGrid gap-px bg-enterprise-border */}
      <BlueprintGrid cols={2} className="gap-px bg-enterprise-border">
        <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 font-mono text-sm tabular-nums font-medium tracking-wide text-enterprise-text">
            {t('billing.dailyRollupsTitle', { count: dailySeries.length })}
          </div>
          {dailySeries.length === 0 ? (
            <div className="p-6 text-center font-mono text-sm tabular-nums text-enterprise-muted">{t('billing.noDailyRollups')}</div>
          ) : (
            <div>
              {dailySeries.map((d, idx) => (
                <PricingRow
                  key={d.date}
                  title={formatDateLocale(d.date, locale)}
                  description={`${t('billing.tokensCount', { count: formatCount(d.tokens, locale) })} · ${t('billing.requestsCount', { count: formatCount(d.requests, locale) })}`}
                  price={cnyFmt.format(d.cost)}
                  period={t('billing.pricing.dailyPeriod')}
                  badge={`${String(idx + 1).padStart(2, '0')}`}
                  className="bg-enterprise-surface hover:bg-enterprise-raised"
                />
              ))}
            </div>
          )}
          <div className="border-t border-enterprise-border bg-enterprise-raised px-3 py-2 font-mono text-sm tabular-nums text-enterprise-muted">
            {t('billing.rollupsVia', { count: dailySeries.length })}
          </div>
        </BlueprintGridCell>
        <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 font-mono text-sm tabular-nums font-medium tracking-wide text-enterprise-text">
            {t('billing.pricingTiersTitle')}
          </div>
          <div>
            {pricingTiers.map((t) => (
              <PricingRow
                key={t.title}
                title={t.title}
                description={t.description}
                price={t.price}
                period={t.period}
                badge={t.badge}
                className="bg-enterprise-surface hover:bg-enterprise-raised"
              />
            ))}
          </div>
          <div className="border-t border-enterprise-border bg-enterprise-raised px-3 py-2 font-mono text-sm tabular-nums text-enterprise-muted">
            {t('billing.tiersNote')}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Subscription — Alipay checkout (Pro 月付); return flow handled in-section */}
      <SubscriptionCard />

      {/* Invoices (发票) — product invoicing module /billing/invoice-requests */}
      <InvoicesCard />

      {/* Inference / Training / Storage usage — each BlueprintGrid edge-to-edge */}
      <BlueprintGrid cols={3} className="gap-px bg-enterprise-border">
        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="mb-2 font-mono text-sm tabular-nums font-medium tracking-wide text-enterprise-text">{t('billing.inferenceUsageTitle')}</div>
          <p className="mb-2 font-mono text-sm tabular-nums text-enterprise-muted">{t('billing.inferenceUsageDesc')}</p>
          <UsageBlock
            query={{
              data: inference.data,
              isLoading: inference.isLoading,
              isFetching: inference.isFetching,
              isError: inference.isError,
              error: inference.error,
              refetch: inference.refetch,
            }}
            emptyLabel={t('billing.noInferenceUsage')}
          />
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="mb-2 font-mono text-sm tabular-nums font-medium tracking-wide text-enterprise-text">{t('billing.trainingUsageTitle')}</div>
          <p className="mb-2 font-mono text-sm tabular-nums text-enterprise-muted">{t('billing.trainingUsageDesc')}</p>
          <UsageBlock
            query={{
              data: training.data,
              isLoading: training.isLoading,
              isFetching: training.isFetching,
              isError: training.isError,
              error: training.error,
              refetch: training.refetch,
            }}
            emptyLabel={t('billing.noTrainingUsage')}
          />
        </BlueprintGridCell>

        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="mb-2 font-mono text-sm tabular-nums font-medium tracking-wide text-enterprise-text">{t('billing.storageUsageTitle')}</div>
          <p className="mb-2 font-mono text-sm tabular-nums text-enterprise-muted">{t('billing.storageUsageDesc')}</p>
          <UsageBlock
            query={{
              data: storage.data,
              isLoading: storage.isLoading,
              isFetching: storage.isFetching,
              isError: storage.isError,
              error: storage.error,
              refetch: storage.refetch,
            }}
            emptyLabel={t('billing.noStorageUsage')}
          />
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Per-billed-unit inference lines — the reconcile surface behind the
          inference rollup (issue 11 item 2); same committed date range. */}
      <InferenceLinesCard rangeFrom={range.from} rangeTo={range.to} />

      {/* Per-run eval charges — "sell eval per run" (backlog 14-S3). */}
      <EvalChargesCard />

      {/* NumberedRow list for quick mono reference — ensures NumberedRow coverage */}
      <BlueprintGrid className="gap-px bg-enterprise-border">
        <BlueprintGridCell className="p-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 font-mono text-sm tabular-nums font-medium tracking-wide text-enterprise-text">
            {t('billing.quickRefsTitle')}
          </div>
          {[
            { n: '01', t: t('billing.quickRefs.costTitle'), d: `total ${cnyFmt.format(totalCost)} · inference ${cnyFmt.format(inferenceRollup?.cost ?? 0)}` },
            { n: '02', t: t('billing.tokensLabel'), d: `${t('billing.tokensCount', { count: formatCount(totalTokens, locale) })} · ${t('billing.dailyCount', { count: formatCount(dailySeries.length, locale) })}` },
            { n: '03', t: t('billing.requestsLabel'), d: `${t('billing.requestsCount', { count: formatCount(dailySeries.reduce((s, x) => s + x.requests, 0), locale) })} ${t('billing.inRangeSuffix')}` },
          ].map((r) => (
            <NumberedRow key={r.n} num={r.n} title={r.t} description={r.d} className="bg-enterprise-surface hover:bg-enterprise-raised" />
          ))}
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Estimate — diagnostics weight (dashed, no shadow) */}
      <TerminalCard title={t('billing.estimate.title')} subtitle={t('billing.estimate.subtitle')} padded={true} className="border-dashed border-enterprise-border bg-enterprise-raised">
        <EstimateBox />
      </TerminalCard>
    </div>
  )
}

// Per-billed-unit inference lines (GET /billing/inference/lines). Page 1 rides
// useOrgQuery per committed filter set; "load more" continues the SAME keyset
// walk by echoing cursor + snapshotTime back — never a fresh walk mid-page.
function InferenceLinesCard({ rangeFrom, rangeTo }: { rangeFrom: string; rangeTo: string }) {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
  const { activeOrgId } = useOrg()
  const [kindFilter, setKindFilter] = useState<'' | 'request' | 'occupancy_cycle'>('')
  const [depInput, setDepInput] = useState('')
  const [depFilter, setDepFilter] = useState('')
  const [extraLines, setExtraLines] = useState<InferenceBillingLine[]>([])
  const [walk, setWalk] = useState<{ nextCursor: string | null; snapshotTime: string | null; linesAvailableFrom: string | null }>({
    nextCursor: null,
    snapshotTime: null,
    linesAvailableFrom: null,
  })
  const [moreLoading, setMoreLoading] = useState(false)
  const [moreErr, setMoreErr] = useState<string | null>(null)

  const { startDate, endDate } = usageWindow(rangeFrom, rangeTo)
  const first = useOrgQuery(
    billingKeys.inferenceLines(rangeFrom, rangeTo, kindFilter, depFilter),
    (orgId) =>
      fetchInferenceLines(orgId, {
        startDate,
        endDate,
        kind: kindFilter === '' ? undefined : kindFilter,
        deploymentId: depFilter === '' ? undefined : depFilter,
        limit: 50,
      }),
    { enabled: !!rangeFrom && !!rangeTo },
  )

  // A refreshed page 1 starts a new walk: drop appended pages and re-capture
  // the cursor/snapshot pair from the response.
  const firstData = first.data
  useEffect(() => {
    setExtraLines([])
    setMoreErr(null)
    setWalk({
      nextCursor: firstData?.nextCursor ?? null,
      snapshotTime: firstData?.snapshotTime ?? null,
      linesAvailableFrom: firstData?.linesAvailableFrom ?? null,
    })
  }, [firstData])

  const lines = useMemo(() => [...(firstData?.lines ?? []), ...extraLines], [firstData, extraLines])

  const loadMore = async () => {
    if (!activeOrgId || !walk.nextCursor || !walk.snapshotTime) return
    setMoreLoading(true)
    setMoreErr(null)
    try {
      const next = await fetchInferenceLines(activeOrgId, {
        startDate,
        endDate,
        kind: kindFilter === '' ? undefined : kindFilter,
        deploymentId: depFilter === '' ? undefined : depFilter,
        limit: 50,
        cursor: walk.nextCursor,
        snapshotTime: walk.snapshotTime,
      })
      setExtraLines((prev) => [...prev, ...next.lines])
      setWalk((w) => ({ ...w, nextCursor: next.nextCursor }))
    } catch (e) {
      setMoreErr(formatApiError(e, t('billing.lines.loadMoreFailed')))
    } finally {
      setMoreLoading(false)
    }
  }

  // The table's deploy marker: a window starting before it is PARTIAL — the
  // line sum understates the usage aggregate for that span (documented gap).
  const partialWindow = walk.linesAvailableFrom !== null && new Date(startDate) < new Date(walk.linesAvailableFrom)

  const columns = useMemo<Column<InferenceBillingLine>[]>(
    () => [
      {
        id: 'billedAt',
        header: t('billing.lines.cols.billedAt'),
        cell: (l) => <span className="whitespace-nowrap">{formatDateTimeLocale(l.billedAt, locale)}</span>,
      },
      {
        id: 'kind',
        header: t('billing.lines.cols.kind'),
        cell: (l) => (
          <span className="inline-flex items-center gap-1">
            <Badge variant={l.kind === 'request' ? 'info' : 'secondary'}>{t(`billing.lines.kinds.${l.kind}`)}</Badge>
            {l.isColdStart ? <span className="text-enterprise-muted">{t('billing.lines.coldStart')}</span> : null}
          </span>
        ),
      },
      {
        id: 'deploymentId',
        header: t('billing.lines.cols.deployment'),
        cell: (l) => <CopyableId id={l.deploymentId} len={8} />,
      },
      {
        id: 'ref',
        header: t('billing.lines.cols.ref'),
        cell: (l) => {
          const ref = l.requestId ?? l.cycleId
          return ref ? <CopyableId id={ref} len={12} /> : <span className="text-enterprise-muted">—</span>
        },
      },
      {
        id: 'gpu',
        header: t('billing.lines.cols.gpu'),
        cell: (l) => (
          <span className="whitespace-nowrap">
            {l.gpuType} ×{l.gpuCount}
          </span>
        ),
      },
      {
        id: 'billedGpuSeconds',
        header: t('billing.lines.cols.billedSeconds'),
        cell: (l) => <span className="tabular-nums">{formatCount(l.billedGpuSeconds, locale)}s</span>,
      },
      {
        id: 'detail',
        header: t('billing.lines.cols.detail'),
        cell: (l) =>
          l.kind === 'request' ? (
            <span className="text-enterprise-muted">{t('billing.lines.forwardPass', { seconds: l.forwardPassSeconds ?? '—' })}</span>
          ) : (
            <span className="text-enterprise-muted">
              {t('billing.lines.cycleBreakdown', { cold: l.coldStartSeconds ?? 0, idle: l.idleSeconds ?? 0 })}
            </span>
          ),
      },
      {
        id: 'costCny',
        header: t('billing.lines.cols.cost'),
        cell: (l) => <span className="tabular-nums">{cnyFmt.format(l.costCny)}</span>,
      },
    ],
    [t, locale, cnyFmt],
  )

  return (
    <BlueprintGrid>
      <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <div className="font-mono text-sm tabular-nums font-medium tracking-wide text-enterprise-text">{t('billing.lines.title')}</div>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              setDepFilter(depInput.trim())
            }}
          >
            <Select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as '' | 'request' | 'occupancy_cycle')}
              className="h-8 font-mono text-xs tabular-nums"
              aria-label={t('billing.lines.kindFilterLabel')}
            >
              <option value="">{t('billing.lines.kindAll')}</option>
              <option value="request">{t('billing.lines.kinds.request')}</option>
              <option value="occupancy_cycle">{t('billing.lines.kinds.occupancy_cycle')}</option>
            </Select>
            <Input
              value={depInput}
              onChange={(e) => setDepInput(e.target.value)}
              placeholder={t('billing.lines.deploymentPlaceholder')}
              className="h-8 w-56 font-mono text-xs tabular-nums"
              aria-label={t('billing.lines.deploymentFilterLabel')}
            />
            <Button type="submit" variant="outline" size="sm" className="font-mono text-xs tabular-nums">
              {t('billing.lines.apply')}
            </Button>
          </form>
        </div>
        {partialWindow ? (
          <p className="border-b border-enterprise-border bg-enterprise-raised px-4 py-2 font-mono text-xs tabular-nums text-enterprise-muted">
            {t('billing.lines.partialWindow', { from: formatDateLocale(walk.linesAvailableFrom ?? '', locale) })}
          </p>
        ) : null}
        {first.isLoading ? (
          <div className="p-4">
            <ListSkeleton count={4} />
          </div>
        ) : first.isError ? (
          <div className="p-4">
            <ListError message={formatApiError(first.error, t('billing.lines.loadFailed'))} onRetry={first.refetch} />
          </div>
        ) : (
          <>
            <Table
              caption={t('billing.lines.caption')}
              columns={columns}
              data={lines}
              density="compact"
              emptyText={t('billing.lines.empty')}
              getRowId={(l) => l.id}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-enterprise-border bg-enterprise-raised px-4 py-2">
              <span className="font-mono text-xs tabular-nums text-enterprise-muted">
                {t('billing.lines.shown', { count: formatCount(lines.length, locale) })}
              </span>
              {moreErr ? (
                <span className="font-mono text-xs tabular-nums text-enterprise-danger" role="alert">
                  {moreErr}
                </span>
              ) : null}
              {walk.nextCursor ? (
                <Button variant="outline" size="sm" onClick={() => void loadMore()} disabled={moreLoading} className="font-mono text-xs tabular-nums">
                  {moreLoading ? t('billing.lines.loadingMore') : t('billing.lines.loadMore')}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}

// Per-run eval charges (GET /billing/eval/charges) — each settled run's priced
// line item. Totals only: the wire never carries a rate or source cost.
function EvalChargesCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
  const charges = useOrgQuery(billingKeys.evalCharges, (orgId) => fetchEvalCharges(orgId, { limit: 50 }))

  const columns = useMemo<Column<EvalRunCharge>[]>(
    () => [
      {
        id: 'createdAt',
        header: t('billing.evalCharges.cols.settledAt'),
        cell: (c) => <span className="whitespace-nowrap">{formatDateTimeLocale(c.createdAt, locale)}</span>,
      },
      {
        id: 'runId',
        header: t('billing.evalCharges.cols.run'),
        cell: (c) => (
          <Link to={`/eval/${encodeURIComponent(c.runId)}`} className="inline-flex items-center gap-1 text-enterprise-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            <CopyableId id={c.runId} len={10} />
          </Link>
        ),
      },
      {
        id: 'gpuType',
        header: t('billing.evalCharges.cols.gpu'),
        cell: (c) => c.gpuType,
      },
      {
        id: 'gpuSeconds',
        header: t('billing.evalCharges.cols.gpuSeconds'),
        cell: (c) => <span className="tabular-nums">{formatCount(c.gpuSeconds, locale)}s</span>,
      },
      {
        id: 'costCny',
        header: t('billing.evalCharges.cols.cost'),
        cell: (c) => <span className="tabular-nums">{cnyFmt.format(c.costCny)}</span>,
      },
    ],
    [t, locale, cnyFmt],
  )

  return (
    <BlueprintGrid>
      <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 font-mono text-sm tabular-nums font-medium tracking-wide text-enterprise-text">
          {t('billing.evalCharges.title')}
        </div>
        {charges.isLoading ? (
          <div className="p-4">
            <ListSkeleton count={3} />
          </div>
        ) : charges.isError ? (
          <div className="p-4">
            <ListError message={formatApiError(charges.error, t('billing.evalCharges.loadFailed'))} onRetry={charges.refetch} />
          </div>
        ) : (
          <Table
            caption={t('billing.evalCharges.caption')}
            columns={columns}
            data={charges.data ?? []}
            density="compact"
            emptyText={t('billing.evalCharges.empty')}
            getRowId={(c) => c.id}
          />
        )}
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}

function EstimateBox() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
  const { activeOrgId } = useOrg()
  const [modelSizeB, setModelSizeB] = useState<number>(7)
  const [datasetRows, setDatasetRows] = useState<number>(10000)
  const [method, setMethod] = useState('lora')
  const [epochs, setEpochs] = useState<number>(3)
  const [gpuType, setGpuType] = useState('A100-80GB')
  const [gpuCount, setGpuCount] = useState<number>(1)
  const [result, setResult] = useState<unknown>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)

  const catalogQuery = useOrgQuery(gpuKeys.catalog, (orgId) => fetchGpuCatalogEntries(orgId))

  // Canonical entries from @/lib/resources/gpu — the option value is the GPU type id.
  const gpuOptions: string[] = useMemo(() => {
    return (catalogQuery.data ?? []).map((g) => g.id).filter((s) => s && s !== '—')
  }, [catalogQuery.data])

  const handleEstimate = async () => {
    if (!activeOrgId) return
    setErr(null)
    setDateError(null)
    setLoading(true)
    try {
      const r = await fetchTrainingEstimate(activeOrgId, { modelSizeB, datasetRows, method, epochs, gpuType, gpuCount })
      setResult(r)
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('common.failed'))
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void handleEstimate()
  }

  const rollup = getBillingRollup(result)
  const costText = rollup?.cost != null ? cnyFmt.format(rollup.cost) : null

  const handleNumber = (setter: (v: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.valueAsNumber
    if (Number.isFinite(v)) setter(v)
    else if (e.target.value === '') setter(0)
    else setter(0)
  }

  const chipActive = (active: boolean) => (active ? 'border-enterprise-indigo bg-enterprise-raised text-enterprise-text' : '')

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset className="space-y-3 border border-enterprise-border bg-enterprise-surface p-3">
        <legend className="px-1 font-mono text-sm tabular-nums font-semibold tracking-wide text-enterprise-subtle">{t('billing.estimate.modelLegend')}</legend>
        <div className="space-y-1">
          <Label htmlFor="est-modelSizeB" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.modelSizeLabel')}</Label>
          <Input
            id="est-modelSizeB"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={modelSizeB}
            onChange={handleNumber(setModelSizeB)}
            className="font-mono text-sm tabular-nums"
            aria-describedby="model-help"
            autoComplete="off"
          />
          <p id="model-help" className="font-mono text-[12px] tabular-nums text-enterprise-muted">
            {t('billing.estimate.modelSizeHelp')}
          </p>
          <div className="flex gap-1.5">
            {[7, 13].map((v) => (
              <Button
                key={v}
                type="button"
                variant="outline"
                size="sm"
                className={chipActive(modelSizeB === v)}
                onClick={() => setModelSizeB(v)}
                aria-pressed={modelSizeB === v}
              >
                {v}B
              </Button>
            ))}
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-3 border border-enterprise-border bg-enterprise-surface p-3">
        <legend className="px-1 font-mono text-sm tabular-nums font-semibold tracking-wide text-enterprise-subtle">{t('billing.estimate.dataLegend')}</legend>
        <div className="space-y-1">
          <Label htmlFor="est-datasetRows" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.datasetRowsLabel')}</Label>
          <Input
            id="est-datasetRows"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={datasetRows}
            onChange={handleNumber(setDatasetRows)}
            className="font-mono text-sm tabular-nums"
            aria-describedby="dataset-help"
          />
          <div className="flex gap-1.5">
            {[10000, 50000].map((v) => (
              <Button
                key={v}
                type="button"
                variant="outline"
                size="sm"
                className={chipActive(datasetRows === v)}
                onClick={() => setDatasetRows(v)}
                aria-pressed={datasetRows === v}
              >
                {v === 10000 ? t('billing.estimate.rows10k') : t('billing.estimate.rows50k')}
              </Button>
            ))}
          </div>
          <p id="dataset-help" className="sr-only">
            {t('billing.estimate.datasetHelp')}
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="est-method" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.methodLabel')}</Label>
            <Select
              id="est-method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="font-mono text-sm tabular-nums"
              aria-describedby="method-help"
            >
              <option value="lora">{t('billing.estimate.lora')}</option>
              <option value="full">{t('billing.estimate.full')}</option>
            </Select>
            <p id="method-help" className="font-mono text-[12px] tabular-nums text-enterprise-muted">
              {t('billing.estimate.methodHelp')}
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="est-epochs" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.epochsLabel')}</Label>
            <Input
              id="est-epochs"
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              value={epochs}
              onChange={handleNumber(setEpochs)}
              className="font-mono text-sm tabular-nums"
            />
            <div className="flex gap-1.5">
              {[1, 3, 5].map((v) => (
                <Button
                  key={v}
                  type="button"
                  variant="outline"
                  size="sm"
                  className={chipActive(epochs === v)}
                  onClick={() => setEpochs(v)}
                  aria-pressed={epochs === v}
                >
                  {String(v)}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-3 border border-enterprise-border bg-enterprise-surface p-3">
        <legend className="px-1 font-mono text-sm tabular-nums font-semibold tracking-wide text-enterprise-subtle">{t('billing.estimate.computeLegend')}</legend>
        <div className="space-y-1">
          <Label htmlFor="est-gpuType" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.gpuTypeLabel')}</Label>
          {gpuOptions.length > 0 ? (
            <Select
              id="est-gpuType"
              value={gpuType}
              onChange={(e) => setGpuType(e.target.value)}
              className="font-mono text-sm tabular-nums"
              autoComplete="off"
              aria-describedby="gpu-help"
            >
              <option value="" disabled>{t('billing.estimate.selectGpu')}</option>
              {gpuOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              id="est-gpuType"
              value={gpuType}
              onChange={(e) => setGpuType(e.target.value)}
              placeholder="A100-80GB"
              className="font-mono text-sm tabular-nums"
              autoComplete="off"
              aria-describedby="gpu-help"
            />
          )}
          <p id="gpu-help" className="font-mono text-sm tabular-nums text-enterprise-muted">
            {t('billing.estimate.notSure')}{' '}
            <Link to="/gpu" className="underline underline-offset-2 hover:text-enterprise-text">
              {t('billing.estimate.viewCatalog')}
            </Link>
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="est-gpuCount" className="font-mono text-sm tabular-nums font-medium tracking-wide">{t('billing.estimate.gpuCountLabel')}</Label>
          <Input
            id="est-gpuCount"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={gpuCount}
            onChange={handleNumber(setGpuCount)}
            className="font-mono text-sm tabular-nums"
          />
          <div className="flex gap-1.5">
            {[1, 2, 4].map((v) => (
              <Button
                key={v}
                type="button"
                variant="outline"
                size="sm"
                className={chipActive(gpuCount === v)}
                onClick={() => setGpuCount(v)}
                aria-pressed={gpuCount === v}
              >
                {String(v)}
              </Button>
            ))}
          </div>
        </div>
      </fieldset>

      <div className="space-y-2">
        <p className="text-center font-mono text-sm tabular-nums text-enterprise-muted">{t('billing.estimate.estimateNote')}</p>
        <Button type="submit" variant="outline" size="default" className="w-full" disabled={loading || !activeOrgId} aria-busy={loading}>
          {loading ? t('billing.estimate.estimating') : t('billing.estimate.estimate')}
        </Button>
      </div>

      {dateError ? (
        <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-sm tabular-nums text-enterprise-danger" role="alert">
          {dateError}
        </div>
      ) : null}

      <div aria-live="polite" role="status" className="space-y-2">
        {err ? (
          <div className="space-y-2">
            <div className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-sm tabular-nums text-enterprise-danger" role="alert">
              {err}
            </div>
            <Button variant="outline" size="sm" type="button" onClick={() => void handleEstimate()}>{t('common.retry')}</Button>
          </div>
        ) : null}

        {result ? (
          <div className="space-y-2">
            <div className="border border-enterprise-border bg-enterprise-surface p-3 font-mono text-sm tabular-nums" role="status">
              {costText ? (
                <>{t('billing.estimateResult', { cost: costText, modelSizeB, method, rows: formatCount(datasetRows, locale), epochs, plural: locale === 'en' && epochs > 1 ? 's' : '', gpuCount: formatCount(gpuCount, locale), gpuType })}</>
              ) : (
                <>{t('billing.estimate.estimatedSeeDetails')}</>
              )}
            </div>
            <TerminalCardDark className="p-0 overflow-hidden">
              <div className="border-b border-enterprise-border px-3 py-2 font-mono text-sm tabular-nums text-[#FAFAFA]/70">{t('billing.estimate.rawEstimateTitle')}</div>
              <div className="p-2">
                <JsonViewer data={result} defaultCollapsed={true} maxHeight="320px" />
              </div>
            </TerminalCardDark>
          </div>
        ) : !err ? (
          <div className="border border-dashed border-enterprise-border bg-enterprise-bg p-4 text-center font-mono text-sm tabular-nums text-enterprise-muted">
            {t('billing.estimate.pickHint')}
          </div>
        ) : null}
      </div>
    </form>
  )
}

const SUBSCRIPTION_POLL_MS = 5000
const SUBSCRIPTION_POLL_WINDOW_MS = 5 * 60_000

/**
 * 订阅（支付宝收银台）— 单一 paid plan（Pro 月付）。无生效订阅 → 升级行 +
 * 发起 checkout（成功后 assign 到收银台 url）；已生效 → 状态/周期 + 取消（ConfirmDialog）。
 * `?checkout=success` 回跳：轮询订阅（5s，上限 5 分钟）直到 active；`?checkout=cancel`：
 * info toast。支付宝会在回跳 url 上附加自己的参数 — 只判 `checkout=` 是否存在，不做精确匹配。
 */
function SubscriptionCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const checkoutFlow = searchParams.get('checkout')
  const [pollDeadline, setPollDeadline] = useState<number | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)

  const subscription = useOrgQuery(billingKeys.subscription, (orgId) => fetchSubscription(orgId), {
    pollMs: SUBSCRIPTION_POLL_MS,
    // Bounded polling: only while the success flow is armed and not yet active.
    pollWhile: (data) =>
      pollDeadline != null && Date.now() < pollDeadline && !(data != null && data.status === 'active'),
  })

  const sub = subscription.data ?? null
  const subActive = sub != null && sub.status === 'active'

  // Arm the ~5-minute poll window when the success flow is present in the URL.
  useEffect(() => {
    if (checkoutFlow === 'success') setPollDeadline((prev) => prev ?? Date.now() + SUBSCRIPTION_POLL_WINDOW_MS)
    else setPollDeadline(null)
  }, [checkoutFlow])

  useEffect(() => {
    if (checkoutFlow === 'cancel') {
      toast({ variant: 'info', title: t('billing.subscription.checkoutCanceled') })
      setSearchParams({}, { replace: true })
    }
  }, [checkoutFlow, toast, setSearchParams, t])

  useEffect(() => {
    if (checkoutFlow === 'success' && subActive) {
      toast({ variant: 'success', title: t('billing.subscription.checkoutSuccess') })
      setPollDeadline(null)
      setSearchParams({}, { replace: true })
    }
  }, [checkoutFlow, subActive, toast, setSearchParams, t])

  const checkout = useOrgMutation(
    (orgId) =>
      createCheckoutSession(orgId, {
        priceId: PRO_MONTHLY_PRICE_ID,
        provider: ALIPAY_PROVIDER,
        successUrl: `${window.location.origin}/billing?checkout=success`,
        cancelUrl: `${window.location.origin}/billing?checkout=cancel`,
      }),
    {
      onSuccess: (session) => {
        toast({ variant: 'success', title: t('billing.subscription.redirecting') })
        window.location.assign(session.url)
      },
      onError: (e) => {
        const msg = formatApiError(e, t('billing.subscription.checkoutFailed'))
        toast({ variant: 'error', title: t('billing.subscription.checkoutFailed'), description: msg })
      },
    },
  )

  const cancel = useOrgMutation(
    (orgId, subscriptionId: string) => cancelSubscription(orgId, subscriptionId),
    {
      onSuccess: () => {
        setConfirmCancel(false)
        toast({ variant: 'success', title: t('billing.subscription.cancelSuccess') })
        if (activeOrgId) void qc.invalidateQueries({ queryKey: billingKeys.subscription(activeOrgId) })
      },
      onError: (e) => {
        const msg = formatApiError(e, t('billing.subscription.cancelFailed'))
        toast({ variant: 'error', title: t('billing.subscription.cancelFailed'), description: msg })
      },
    },
  )

  if (!activeOrgId) return null

  const pollExpired = pollDeadline != null && Date.now() >= pollDeadline && !subActive
  const periodUntil = sub?.currentPeriodEnd ? formatDateLocale(sub.currentPeriodEnd, locale) : '—'

  return (
    <BlueprintGrid>
      <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 font-mono text-sm tabular-nums font-medium tracking-wide text-enterprise-text">
          {t('billing.subscription.title')}
        </div>
        {checkoutFlow === 'success' && !subActive ? (
          <div
            role="status"
            className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-raised px-4 py-2 font-mono text-sm tabular-nums text-enterprise-muted"
          >
            <span>{t('billing.subscription.checkoutPending')}</span>
            {pollExpired ? (
              <>
                <Button variant="outline" size="sm" onClick={() => void subscription.refetch()}>
                  {t('billing.subscription.refresh')}
                </Button>
                <span>{t('billing.subscription.pendingHint')}</span>
              </>
            ) : null}
          </div>
        ) : null}
        {subscription.isLoading ? (
          <div className="p-4">
            <ListSkeleton count={1} />
          </div>
        ) : subscription.isError ? (
          <div className="p-4">
            <ListError
              message={formatApiError(subscription.error, t('billing.failedToLoad'))}
              onRetry={subscription.refetch}
            />
          </div>
        ) : subActive && sub ? (
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Badge variant={sub.status === 'active' ? 'success' : stateBadge(sub.status)}>
              {t('billing.subscription.statusActive')}
            </Badge>
            <span className="font-mono text-sm tabular-nums font-medium text-enterprise-text">
              {t('billing.subscription.planLabel')}
            </span>
            <span className="font-mono text-sm tabular-nums text-enterprise-muted">
              {t('billing.subscription.providerAlipay')}
            </span>
            <span className="font-mono text-sm tabular-nums text-enterprise-muted">
              {t('billing.subscription.periodUntil', { date: periodUntil })}
            </span>
            <div className="ml-auto">
              <Button variant="outline" size="sm" onClick={() => setConfirmCancel(true)}>
                {t('billing.subscription.cancelSubscription')}
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <p className="px-4 pt-3 font-mono text-sm tabular-nums text-enterprise-muted">
              {t('billing.subscription.noSubscription')}
            </p>
            <PricingRow
              title={t('billing.subscription.planLabel')}
              price={t('billing.subscription.price')}
              badge="PRO"
              className="bg-enterprise-surface hover:bg-enterprise-raised"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-enterprise-border bg-enterprise-raised px-3 py-2">
              <span className="font-mono text-sm tabular-nums text-enterprise-subtle">
                {t('billing.subscription.cashierNote')}
              </span>
              <Button
                size="sm"
                loading={checkout.isPending}
                disabled={checkout.isPending}
                aria-busy={checkout.isPending || undefined}
                onClick={() => checkout.mutate()}
              >
                {t('billing.subscription.cta')}
              </Button>
            </div>
          </div>
        )}
        <ConfirmDialog
          open={confirmCancel}
          onOpenChange={setConfirmCancel}
          title={t('billing.subscription.cancelConfirmTitle')}
          description={t('billing.subscription.cancelConfirmBody')}
          confirmText={t('billing.subscription.cancelSubscription')}
          cancelText={t('common.cancel')}
          variant="destructive"
          loading={cancel.isPending}
          onConfirm={() => {
            if (sub) cancel.mutate(sub.id)
          }}
        />
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}

// ── 发票（invoice requests）— product invoicing module /billing/invoice-requests ──
// v1 是「粘贴订单号」UX：支付宝账单里的商户订单号（out_trade_no）是唯一凭据 — 后端没有
// 交易历史端点。amountCents/invoiceNumber 由后台人工开具时回填，开具前显示 —。
// Status badge palette — existing Badge variants only (no new state colors).

type TranslateFn = (key: string, opts?: Record<string, unknown>) => string

const INVOICE_STATUS_VARIANT: Record<InvoiceStatus, 'info' | 'success' | 'secondary'> = {
  requested: 'info',
  issued: 'success',
  voided: 'secondary',
}

/**
 * Map invoicing.* error codes to humanized copy — same shape as humanizeMemberError:
 * product codes arrive as ApiError/GatewayApiError carrying `code` (backend wraps
 * them in {success:false, error:{code,message}}). Unmapped codes fall through to
 * formatApiError.
 */
function humanizeInvoiceError(e: unknown, t: TranslateFn, fallback: string): string {
  const code = e instanceof ApiError || e instanceof GatewayApiError ? (e.code ?? '') : ''
  if (code.includes('TRADE_NOT_FOUND')) return t('invoices.errors.tradeNotFound')
  if (code.includes('TRADE_NOT_CONFIRMED')) return t('invoices.errors.tradeNotConfirmed')
  if (code.includes('ALREADY_REQUESTED')) return t('invoices.errors.alreadyRequested')
  return formatApiError(e, fallback)
}

function InvoicesCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const tr = t as unknown as TranslateFn
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])

  const [outTradeNo, setOutTradeNo] = useState('')
  const [titleType, setTitleType] = useState<InvoiceTitleType>('personal')
  const [title, setTitle] = useState('')
  const [taxId, setTaxId] = useState('')
  const [requestErr, setRequestErr] = useState<string | null>(null)

  const list = useOrgQuery(invoicesKeys.list, (orgId) => fetchInvoices(orgId))
  const invoices = list.data ?? []

  const request = useOrgMutation(
    (orgId, vars: { outTradeNo: string; titleType: InvoiceTitleType; title: string; taxId?: string }) =>
      requestInvoice(orgId, vars),
    {
      onSuccess: (invoice) => {
        setOutTradeNo('')
        setTitle('')
        setTaxId('')
        setRequestErr(null)
        void qc.invalidateQueries({ queryKey: ['invoice-requests', activeOrgId] })
        toast({
          variant: 'success',
          title: t('invoices.toasts.requestedTitle'),
          description: t('invoices.toasts.requestedDesc', { title: invoice.title }),
        })
      },
      onError: (e) => {
        const msg = humanizeInvoiceError(e, tr, t('invoices.errors.failedToRequest'))
        setRequestErr(msg)
        toast({ variant: 'error', title: t('invoices.errors.failedToRequest'), description: msg })
      },
    },
  )

  const trimmedTradeNo = outTradeNo.trim()
  const trimmedTitle = title.trim()
  const trimmedTaxId = taxId.trim()
  // Client-side mirror of the backend Zod rules: company title requires taxId.
  const canSubmit =
    !!trimmedTradeNo && !!trimmedTitle && (titleType === 'personal' || !!trimmedTaxId) && !request.isPending

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!canSubmit) return
    request.mutate({
      outTradeNo: trimmedTradeNo,
      titleType,
      title: trimmedTitle,
      ...(titleType === 'company' ? { taxId: trimmedTaxId } : {}),
    })
  }

  const columns: Column<Invoice>[] = [
    {
      id: 'status',
      header: t('invoices.table.status'),
      cell: (inv) => (
        <Badge variant={INVOICE_STATUS_VARIANT[inv.status] ?? 'secondary'} className="px-1.5 py-0">
          {t(`invoices.status.${inv.status}`, { defaultValue: inv.status })}
        </Badge>
      ),
    },
    {
      id: 'title',
      header: t('invoices.table.title'),
      cell: (inv) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-enterprise-text">{inv.title}</span>
          <Badge variant="outline" className="px-1.5 py-0">
            {t(inv.titleType === 'company' ? 'invoices.titleTypeCompany' : 'invoices.titleTypePersonal')}
          </Badge>
        </div>
      ),
    },
    {
      id: 'outTradeNo',
      header: t('invoices.table.outTradeNo'),
      cell: (inv) => <CopyableId id={inv.outTradeNo} middle />,
    },
    {
      id: 'amount',
      header: t('invoices.table.amount'),
      cell: (inv) => (
        <span className="text-enterprise-muted">
          {inv.amountCents != null ? cnyFmt.format(inv.amountCents / 100) : '—'}
        </span>
      ),
    },
    {
      id: 'invoiceNumber',
      header: t('invoices.table.invoiceNumber'),
      cell: (inv) => <span className="text-enterprise-muted">{inv.invoiceNumber ?? '—'}</span>,
    },
    {
      id: 'createdAt',
      header: t('invoices.table.createdAt'),
      cell: (inv) => {
        const created = (() => {
          try {
            return formatDateLocale(inv.createdAt, locale)
          } catch {
            return inv.createdAt
          }
        })()
        return <span className="text-enterprise-muted">{created}</span>
      },
    },
  ]

  return (
    <div className="space-y-6">
      {/* Invoice request list */}
      <BlueprintGrid className="gap-px bg-enterprise-border">
        <BlueprintGridCell className="p-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <ReceiptText className="h-4 w-4 text-enterprise-muted" aria-hidden="true" />
            <h2 className="font-mono text-xs font-medium tabular-nums tracking-wide text-enterprise-text">{t('invoices.listTitle')}</h2>
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">
              {t('invoices.invoiceCount', { count: formatCount(invoices.length, locale) })}
            </span>
          </div>
          {list.isLoading ? (
            <div className="p-4">
              <ListSkeleton count={1} />
            </div>
          ) : list.isError ? (
            <div className="p-4">
              <ListError
                message={`${t('common.error')}: ${formatApiError(list.error, String(list.error))}`}
                onRetry={() => void list.refetch()}
              />
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-4">
              <EmptyState
                illustration="generic"
                title={t('invoices.emptyTitle')}
                description={t('invoices.emptyHint')}
              />
            </div>
          ) : (
            <div className="p-4">
              <Table<Invoice>
                caption={t('invoices.listTitle')}
                ariaLabel={t('invoices.listTitle')}
                columns={columns}
                data={invoices}
                density="compact"
                getRowId={(row) => row.id}
                emptyText={t('invoices.emptyTitle')}
              />
            </div>
          )}
          <div className="border-t border-enterprise-border bg-enterprise-raised px-3 py-2 font-mono text-xs tabular-nums text-enterprise-muted">
            {t('invoices.listDesc')}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Request form — paste-the-order-number UX (out_trade_no from the Alipay bill) */}
      <TerminalCard title={t('invoices.formTitle')} subtitle={t('invoices.formSubtitle')} padded={true}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="invoice-out-trade-no" className="font-mono text-xs tabular-nums tracking-wide">
              {t('invoices.outTradeNoLabel')}
            </Label>
            <Input
              id="invoice-out-trade-no"
              value={outTradeNo}
              onChange={(e) => setOutTradeNo(e.target.value)}
              placeholder={t('invoices.outTradeNoPlaceholder')}
              maxLength={64}
              required
              className="font-mono text-xs tabular-nums"
            />
            <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('invoices.outTradeNoHelp')}</p>
          </div>

          <div className="space-y-1.5">
            <Label className="font-mono text-xs tabular-nums tracking-wide">{t('invoices.titleTypeLabel')}</Label>
            <div className="flex items-center gap-1 border border-enterprise-border bg-enterprise-raised p-1" role="group" aria-label={t('invoices.titleTypeLabel')}>
              {(['personal', 'company'] as const).map((tt) => (
                <button
                  key={tt}
                  type="button"
                  aria-pressed={titleType === tt}
                  onClick={() => setTitleType(tt)}
                  className={
                    titleType === tt
                      ? 'bg-enterprise-indigo px-3 py-1 font-mono text-sm tabular-nums font-medium text-enterprise-text'
                      : 'px-3 py-1 font-mono text-sm tabular-nums font-medium text-enterprise-muted hover:bg-enterprise-surface hover:text-enterprise-text'
                  }
                >
                  {tt === 'personal' ? t('invoices.titleTypePersonal') : t('invoices.titleTypeCompany')}
                </button>
              ))}
            </div>
            <p className="font-mono text-xs tabular-nums text-enterprise-muted">
              {titleType === 'personal' ? t('invoices.titleTypePersonalHint') : t('invoices.titleTypeCompanyHint')}
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="invoice-title" className="font-mono text-xs tabular-nums tracking-wide">
                {t('invoices.titleLabel')}
              </Label>
              <Input
                id="invoice-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={titleType === 'company' ? t('invoices.titlePlaceholderCompany') : t('invoices.titlePlaceholderPersonal')}
                maxLength={120}
                required
                className="font-mono text-xs tabular-nums"
              />
            </div>
            {titleType === 'company' ? (
              <div className="space-y-1.5">
                <Label htmlFor="invoice-tax-id" className="font-mono text-xs tabular-nums tracking-wide">
                  {t('invoices.taxIdLabel')}
                </Label>
                <Input
                  id="invoice-tax-id"
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  placeholder={t('invoices.taxIdPlaceholder')}
                  maxLength={32}
                  required
                  className="font-mono text-xs tabular-nums"
                />
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-end">
            <Button type="submit" loading={request.isPending} disabled={!canSubmit} aria-busy={request.isPending || undefined}>
              {request.isPending ? t('invoices.submitting') : t('invoices.submit')}
            </Button>
          </div>
          {requestErr && <ListError message={requestErr} />}
        </form>
      </TerminalCard>
    </div>
  )
}
