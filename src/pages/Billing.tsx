import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { formatDateLocale } from '@/lib/unwrap'
import { Calendar } from 'lucide-react'
import { Loader2 } from '@/components/ui/icon'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { PricingRow } from '@/components/blueprint/PricingRow'
import { PageHeader } from '@/components/PageHeader'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { UsageBlock } from './billing/UsageBlock'
import { AnimatedCny } from './billing/AnimatedCny'
import { InferenceLinesCard } from './billing/InferenceLinesCard'
import { EvalChargesCard } from './billing/EvalChargesCard'
import { EstimateBox } from './billing/EstimateBox'
import { SubscriptionCard } from './billing/SubscriptionCard'
import { InvoicesCard } from './billing/InvoicesCard'
import { useUsageRange } from './billing/useUsageRange'

export function Billing() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
  const { activeOrgId } = useOrg()
  const {
    from,
    setFrom,
    to,
    setTo,
    range,
    dateError,
    lastFetchedAt,
    isRangeInvalid,
    isSevenActive,
    isThirtyActive,
    inference,
    training,
    storage,
    isFetching,
    inferenceUsage,
    trainingUsage,
    storageUsage,
    usageReady,
    hasAnyData,
    handleFetch,
    handlePreset,
  } = useUsageRange()

  const handleCopyTotal = async () => {
    const text = [
      `${t('billing.inferenceLabel')} ${formatCount(Math.round(inferenceUsage?.value ?? 0), locale)} GPU·s`,
      `${t('billing.trainingLabel')} ${formatCount(Math.round(trainingUsage?.value ?? 0), locale)} GPU·s`,
      `${t('billing.storageLabel')} ${cnyFmt.format(storageUsage?.value ?? 0)}`,
      `${formatDateLocale(range.from, locale)} – ${formatDateLocale(range.to, locale)}`,
    ].join(' · ')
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


      {/* Usage strip — the real aggregates: inference/training GPU-seconds + storage CNY */}
      <BlueprintGrid>
        <BlueprintGridCell>
          <div className="flex flex-wrap items-baseline gap-4">
            <div className="flex flex-col gap-1">
              <AnimatedCny className="font-mono text-xl font-semibold tabular-nums text-enterprise-text" value={usageReady ? (storageUsage?.value ?? 0) : 0} />
              <span className="font-mono text-sm tabular-nums text-enterprise-muted">
                {t('billing.storageLabel')} {t('billing.currencyCny')} <span aria-hidden="true">·</span> {formatDateLocale(range.from, locale)} – {formatDateLocale(range.to, locale)}
                {!hasAnyData && usageReady ? <span className="ml-2 font-mono text-sm tabular-nums text-enterprise-muted">{t('billing.noUsageYet')}</span> : null}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2 font-mono text-sm tabular-nums text-enterprise-muted">
              <span>{t('billing.inferenceLabel')} {formatCount(Math.round(inferenceUsage?.value ?? 0), locale)} GPU·s</span>
              <span aria-hidden="true">·</span>
              <span>{t('billing.trainingLabel')} {formatCount(Math.round(trainingUsage?.value ?? 0), locale)} GPU·s</span>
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
          {hasAnyData ? (
            <Link
              to="/observability"
              className="mt-2 inline-flex font-mono text-sm tabular-nums text-enterprise-indigo hover:text-[#818cf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('billing.viewByDeployment')}
            </Link>
          ) : null}
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Pricing tiers — static rate card */}
      <BlueprintGrid cols={1} className="gap-px bg-enterprise-border">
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
            unit="gpu-second"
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
            unit="gpu-second"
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
            unit="cny"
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
            { n: '01', t: t('billing.inferenceLabel'), d: `${formatCount(Math.round(inferenceUsage?.value ?? 0), locale)} GPU·s ${t('billing.inRangeSuffix')}` },
            { n: '02', t: t('billing.trainingLabel'), d: `${formatCount(Math.round(trainingUsage?.value ?? 0), locale)} GPU·s ${t('billing.inRangeSuffix')}` },
            { n: '03', t: t('billing.storageLabel'), d: `${cnyFmt.format(storageUsage?.value ?? 0)} ${t('billing.inRangeSuffix')}` },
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
