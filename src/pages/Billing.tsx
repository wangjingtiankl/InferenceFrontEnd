import { useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { handleTablistKeyDown } from '@/lib/tablist'
import { useOrgGuard } from '@/components/OrgGuard'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/input'
import { DateField } from '@/components/ui/date-field'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatPrice } from '@/lib/format'
import { formatDateLocale } from '@/lib/unwrap'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { ListError } from '@/components/ui/list-row'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { PricingRow } from '@/components/blueprint/PricingRow'
import { GPU_BANDS, GPU_BAND_ORDER } from '@/lib/gpuBands'
import { PageHeader } from '@/components/PageHeader'
import { UsageBlock } from './billing/UsageBlock'
import { InferenceLinesCard } from './billing/InferenceLinesCard'
import { EvalChargesCard } from './billing/EvalChargesCard'
import { EstimateBox } from './billing/EstimateBox'
import { WalletCard } from './billing/WalletCard'
import { ReferralCard } from './billing/ReferralCard'
import { InvoicesCard } from './billing/InvoicesCard'
import { useUsageRange } from './billing/useUsageRange'
import { useOrgQuery } from '@/lib/queries'
import { deploymentsKeys, fetchMeteredEligibility } from '@/lib/resources/deployments'
import i18n from '@/i18n'
import operatorZh from '@/locales/operator.zh.json'
import operatorEn from '@/locales/operator.en.json'

i18n.addResourceBundle('zh', 'pricing', operatorZh, true, true)
i18n.addResourceBundle('en', 'pricing', operatorEn, true, true)

export function Billing() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const orgGuard = useOrgGuard({ titleKey: 'billing.title', descKey: 'billing.noOrgDescription' })
  const [searchParams, setSearchParams] = useSearchParams()
  const BILLING_TABS = ['overview', 'usage', 'invoices', 'estimate'] as const
  const rawTab = searchParams.get('tab')
  const activeTab = (BILLING_TABS as readonly string[]).includes(rawTab ?? '') ? (rawTab as (typeof BILLING_TABS)[number]) : 'overview'
  const setActiveTab = (tab: (typeof BILLING_TABS)[number]) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    setSearchParams(next, { replace: true })
  }
  const tabRefs = useRef<Partial<Record<(typeof BILLING_TABS)[number], HTMLButtonElement | null>>>({})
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
    storage,
    isFetching,
    handleFetch,
    handlePreset,
  } = useUsageRange()

  const meteredAllowedQ = useOrgQuery(deploymentsKeys.meteredEligibility, (orgId) => fetchMeteredEligibility(orgId))
  const meteredAllowed = meteredAllowedQ.data ?? false


  if (orgGuard.state !== 'ready')
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="billing.title" descriptionKey="billing.description" />
        </div>
        {orgGuard.node}
      </BlueprintShell>
    )

  const pricingTiers = [
    ...(meteredAllowed
      ? GPU_BAND_ORDER.map((key) => ({
          title: key,
          description: t(`pricing:desc.${key}`),
          price: formatPrice(GPU_BANDS[key], { locale }),
          period: t('pricing:rateUnit'),
          badge: '¥',
        }))
      : []),
    {
      title: t('billing.pricing.storage'),
      description: t('billing.pricing.storageDesc'),
      price: t('billing.pricing.storagePrice'),
      period: t('billing.pricing.storagePeriod'),
      badge: 'GB',
    },
  ]

  return (
    <BlueprintShell>
      <div className="space-y-0">
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader
          titleKey="billing.title"
          descriptionKey="billing.headerDescription"
        />
      </div>

      <div
        className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-bg px-4 py-2.5"
        role="tablist"
        aria-label={t('billing.tabs.aria')}
        onKeyDown={(e) => handleTablistKeyDown(e, BILLING_TABS, activeTab, setActiveTab, tabRefs)}
      >
        {BILLING_TABS.map((tab) => (
          <button
            key={tab}
            ref={(el) => { tabRefs.current[tab] = el }}
            id={`billing-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`billing-panel-${tab}`}
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => setActiveTab(tab)}
            className={`inline-flex min-h-9 items-center rounded-full border px-3.5 text-xs font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${activeTab === tab ? 'border-enterprise-indigo bg-enterprise-indigo text-white' : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text'}`}
          >
            {t(`billing.tabs.${tab}`)}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id="billing-panel-overview"
        aria-labelledby="billing-tab-overview"
        hidden={activeTab !== 'overview'}
        className="border-b border-enterprise-border"
      >
        <WalletCard />
        <ReferralCard />
      </div>

      <div
        role="tabpanel"
        id="billing-panel-usage"
        aria-labelledby="billing-tab-usage"
        hidden={activeTab !== 'usage'}
      >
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
              <DateField
                id="billing-from"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-40"
                inputClassName="h-8 font-mono text-xs tabular-nums"
                aria-invalid={isRangeInvalid || !!dateError}
                pickerLabel={`${t('billing.fromDate')} · ${t('common.datePicker')}`}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="billing-to" className="text-xs font-medium tracking-wide">{t('billing.toDate')}</Label>
              <DateField
                id="billing-to"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-40"
                inputClassName="h-8 font-mono text-xs tabular-nums"
                aria-invalid={isRangeInvalid || !!dateError}
                pickerLabel={`${t('billing.toDate')} · ${t('common.datePicker')}`}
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

      <div className="border-b border-enterprise-border">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-sm font-semibold text-enterprise-text">{t('billing.usageTitle')}</span>
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">
              {formatDateLocale(range.from, locale)} – {formatDateLocale(range.to, locale)}
            </span>
          </div>
        </div>
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border border-0">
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
            />
          </BlueprintGridCell>
        </BlueprintGrid>
        <div className="border-t border-enterprise-border bg-enterprise-raised px-4 py-2 text-xs text-enterprise-muted">
          {t('billing.billingCurrency', { footnote: t('billing.priceFootnote') })}
        </div>
      </div>

      <div className="border-b border-enterprise-border">
        <InferenceLinesCard rangeFrom={range.from} rangeTo={range.to} />
      </div>
      <div className="border-b border-enterprise-border">
        <EvalChargesCard />
      </div>
      </div>

      <div
        role="tabpanel"
        id="billing-panel-estimate"
        aria-labelledby="billing-tab-estimate"
        hidden={activeTab !== 'estimate'}
      >
      <TerminalCard title={t('billing.estimate.title')} subtitle={t('billing.estimate.subtitle')} padded={true} className="border-0 border-dashed border-b border-enterprise-border bg-enterprise-raised">
        <EstimateBox />
      </TerminalCard>
      </div>

      <div
        role="tabpanel"
        id="billing-panel-invoices"
        aria-labelledby="billing-tab-invoices"
        hidden={activeTab !== 'invoices'}
      >
      <div className="border-b border-enterprise-border">
        <InvoicesCard />
      </div>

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
            <span className="mt-1 block">{meteredAllowed ? t('pricing:billingRule') : t('pricing:packageRule')}</span>
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>
      </div>

      </div>
      </div>
    </BlueprintShell>
  )
}
