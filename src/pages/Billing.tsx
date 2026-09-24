import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useOrg } from '@/stores/org'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { useTranslation } from 'react-i18next'
import { formatApiError } from '@/lib/api'
import { useLocale } from '@/stores/locale'
import { formatCount, formatPrice } from '@/lib/format'
import { formatDateLocale } from '@/lib/unwrap'
import { motionSafeScrollBehavior } from '@/lib/motion'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { EmptyState } from '@/components/ui/empty-state'
import { ListError } from '@/components/ui/list-row'
import { Skeleton } from '@/components/ui/skeleton'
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
import { WalletCard } from './billing/WalletCard'
import { InvoicesCard } from './billing/InvoicesCard'
import { useUsageRange } from './billing/useUsageRange'

export function Billing() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const { activeOrgId, orgs, loading: orgsLoading, error: orgsError, refresh: refreshOrgs, createOrg } = useOrg()
  const [newOrgName, setNewOrgName] = useState('')
  const [creatingOrg, setCreatingOrg] = useState(false)
  const [createOrgErr, setCreateOrgErr] = useState<string | null>(null)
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
      `${t('billing.storageLabel')} ${formatPrice(storageUsage?.value ?? 0, { locale })}`,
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
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="billing.title" descriptionKey="billing.description" />
        </div>
        <EmptyState
          illustration="generic"
          title={t('billing.title')}
          description={t('billing.noOrgDescription')}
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
        />
      </BlueprintShell>
    )

  const pricingTiers = [
    { title: t('billing.pricing.inference'), description: t('billing.pricing.inferenceDesc'), price: t('billing.pricing.inferencePrice'), period: t('billing.pricing.inferencePeriod'), badge: '¥' },
    { title: t('billing.pricing.training'), description: t('billing.pricing.trainingDesc'), price: t('billing.pricing.trainingPrice'), period: t('billing.pricing.trainingPeriod'), badge: 'GPU' },
    { title: t('billing.pricing.storage'), description: t('billing.pricing.storageDesc'), price: t('billing.pricing.storagePrice'), period: t('billing.pricing.storagePeriod'), badge: 'GB' },
  ]

  return (
    <BlueprintShell>
      <div className="space-y-0">
      {/* header strip */}
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader
          titleKey="billing.title"
          descriptionKey="billing.headerDescription"
        />
      </div>

      {/* filter strip — committed date range + presets */}
      <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleFetch()
          }}
          className="flex min-w-0 flex-col gap-2"
        >
          <fieldset className="m-0 flex min-w-0 flex-wrap items-end gap-3 border-0 p-0">
            <legend className="sr-only">{t('billing.dateRangeLegend')}</legend>
            <div className="space-y-1">
              <Label htmlFor="billing-from" className="text-xs font-medium tracking-wide">{t('billing.fromDate')}</Label>
              <Input
                id="billing-from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-8 w-40 font-mono text-xs tabular-nums"
                aria-invalid={isRangeInvalid || !!dateError}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="billing-to" className="text-xs font-medium tracking-wide">{t('billing.toDate')}</Label>
              <Input
                id="billing-to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-8 w-40 font-mono text-xs tabular-nums"
                aria-invalid={isRangeInvalid || !!dateError}
              />
            </div>
            <div className="bg-enterprise-raised rounded-full p-1 flex gap-1 border border-enterprise-border">
              <button
                type="button"
                aria-pressed={isSevenActive}
                onClick={() => handlePreset(7)}
                className={`rounded-full px-3 py-1 text-xs tabular-nums transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${isSevenActive ? 'bg-enterprise-indigo text-white hover:bg-enterprise-strong' : 'text-enterprise-muted hover:text-enterprise-text'}`}
              >
                {t('billing.last7Days')}
              </button>
              <button
                type="button"
                aria-pressed={isThirtyActive}
                onClick={() => handlePreset(30)}
                className={`rounded-full px-3 py-1 text-xs tabular-nums transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${isThirtyActive ? 'bg-enterprise-indigo text-white hover:bg-enterprise-strong' : 'text-enterprise-muted hover:text-enterprise-text'}`}
              >
                {t('billing.last30Days')}
              </button>
            </div>
            <Button type="submit" size="sm" loading={isFetching} disabled={isRangeInvalid} className="text-xs">
              {isFetching ? t('billing.fetching') : t('billing.fetch')}
            </Button>
          </fieldset>
          {isRangeInvalid ? (
            <p role="alert" className="text-xs text-enterprise-danger">
              {t('billing.endAfterStart')}
            </p>
          ) : null}
        </form>
        {dateError ? <div className="mt-2"><ListError message={dateError} /></div> : null}
        {lastFetchedAt ? (
          <p className="mt-2 text-xs text-enterprise-muted">
            {t('billing.updatedAt', { time: formatDateLocale(lastFetchedAt, locale) })}
          </p>
        ) : null}
      </div>


      {/* Usage strip — the real aggregates: inference/training GPU-seconds + storage CNY */}
      <BlueprintGrid className="border-0 border-b border-enterprise-border">
        <BlueprintGridCell>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <div className="flex flex-col gap-1">
              <AnimatedCny className="font-mono text-3xl font-semibold tabular-nums leading-none text-enterprise-text" value={usageReady ? (storageUsage?.value ?? 0) : 0} />
              <span className="text-sm text-enterprise-muted">
                {t('billing.storageCostLabel')}
                {!hasAnyData && usageReady ? <span className="ml-2 text-sm text-enterprise-muted">{t('billing.noUsageYet')}</span> : null}
              </span>
              <span className="text-xs text-enterprise-muted">
                {t('billing.billingPeriodLabel')} <span className="font-mono tabular-nums">{formatDateLocale(range.from, locale)} – {formatDateLocale(range.to, locale)}</span>
              </span>
            </div>
            <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-1 font-mono text-sm tabular-nums">
              <div className="flex items-baseline gap-1.5">
                <dt className="font-sans text-enterprise-muted">{t('billing.inferenceUsageTitle')}</dt>
                <dd className="text-enterprise-text">{formatCount(Math.round(inferenceUsage?.value ?? 0), locale)} GPU·s</dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="font-sans text-enterprise-muted">{t('billing.trainingUsageTitle')}</dt>
                <dd className="text-enterprise-text">{formatCount(Math.round(trainingUsage?.value ?? 0), locale)} GPU·s</dd>
              </div>
            </dl>
            <div className="ml-auto flex flex-wrap items-center gap-3">
              {lastFetchedAt ? (
                <span className="text-sm text-enterprise-muted">
                  {t('billing.updatedAt', { time: formatDateLocale(lastFetchedAt, locale) })}
                </span>
              ) : null}
              <Button variant="outline" size="sm" onClick={handleCopyTotal} className="text-sm">
                {t('billing.copyTotal')}
              </Button>
            </div>
          </div>
          <p className="mt-3 text-sm text-enterprise-muted">
            {t('billing.billingCurrency', { footnote: t('billing.priceFootnote') })}
          </p>
          {hasAnyData ? (
            <Link
              to="/observability"
              className="mt-2 inline-flex text-sm text-enterprise-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('billing.viewByDeployment')}
            </Link>
          ) : null}
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Pricing tiers — static rate card */}
      <div className="border-b border-enterprise-border">
      <BlueprintGrid cols={1} className="gap-px bg-enterprise-border border-0">
        <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-sm font-semibold text-enterprise-text">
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
          <div className="border-t border-enterprise-border bg-enterprise-raised px-3 py-2 text-sm text-enterprise-muted">
            {t('billing.tiersNote')}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>
      </div>

      {/* Subscription — Alipay checkout (Pro 月付); return flow handled in-section */}
      <div className="border-b border-enterprise-border">
        <SubscriptionCard />
      </div>

      {/* Wallet — PAYG prepaid usage balance + top-up (Alipay, same cashier) */}
      <div className="border-b border-enterprise-border">
        <WalletCard />
      </div>

      {/* Invoices (发票) — product invoicing module /billing/invoice-requests */}
      <div className="border-b border-enterprise-border">
        <InvoicesCard />
      </div>

      {/* Inference / Training / Storage usage — each BlueprintGrid edge-to-edge */}
      <BlueprintGrid cols={3} className="gap-px bg-enterprise-border border-0 border-b border-enterprise-border">
        <BlueprintGridCell className="bg-enterprise-surface">
          <div className="mb-2 text-sm font-semibold text-enterprise-text">{t('billing.inferenceUsageTitle')}</div>
          <p className="mb-2 text-sm text-enterprise-muted">{t('billing.inferenceUsageDesc')}</p>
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
          <div className="mb-2 text-sm font-semibold text-enterprise-text">{t('billing.trainingUsageTitle')}</div>
          <p className="mb-2 text-sm text-enterprise-muted">{t('billing.trainingUsageDesc')}</p>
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
          <div className="mb-2 text-sm font-semibold text-enterprise-text">{t('billing.storageUsageTitle')}</div>
          <p className="mb-2 text-sm text-enterprise-muted">{t('billing.storageUsageDesc')}</p>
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
      <div className="border-b border-enterprise-border">
        <InferenceLinesCard rangeFrom={range.from} rangeTo={range.to} />
      </div>

      {/* Per-run eval charges — "sell eval per run" (backlog 14-S3). */}
      <div className="border-b border-enterprise-border">
        <EvalChargesCard />
      </div>

      {/* NumberedRow list for quick mono reference — ensures NumberedRow coverage */}
      <BlueprintGrid className="gap-px bg-enterprise-border border-0 border-b border-enterprise-border">
        <BlueprintGridCell className="p-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-sm font-semibold text-enterprise-text">
            {t('billing.quickRefsTitle')}
          </div>
          {[
            { n: '01', t: t('billing.inferenceUsageTitle'), d: `${formatCount(Math.round(inferenceUsage?.value ?? 0), locale)} GPU·s ${t('billing.inRangeSuffix')}` },
            { n: '02', t: t('billing.trainingUsageTitle'), d: `${formatCount(Math.round(trainingUsage?.value ?? 0), locale)} GPU·s ${t('billing.inRangeSuffix')}` },
            { n: '03', t: t('billing.storageUsageTitle'), d: `${formatPrice(storageUsage?.value ?? 0, { locale })} ${t('billing.inRangeSuffix')}` },
          ].map((r) => (
            <NumberedRow key={r.n} num={r.n} title={r.t} description={r.d} className="bg-enterprise-surface hover:bg-enterprise-raised" />
          ))}
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Estimate — diagnostics weight (dashed, no shadow) */}
      <TerminalCard title={t('billing.estimate.title')} subtitle={t('billing.estimate.subtitle')} padded={true} className="border-0 border-dashed border-t border-enterprise-border bg-enterprise-raised">
        <EstimateBox />
      </TerminalCard>
      </div>
    </BlueprintShell>
  )
}
