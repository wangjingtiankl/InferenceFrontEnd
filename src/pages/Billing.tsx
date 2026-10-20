import { useOrgGuard } from '@/components/OrgGuard'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatCount, formatPrice } from '@/lib/format'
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
import { fetchReservedPackages, RESERVED_PACKAGE_DURATIONS } from '@/lib/resources/reservedEndpoints'

export function Billing() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const orgGuard = useOrgGuard({ titleKey: 'billing.title', descKey: 'billing.noOrgDescription' })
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
    handleFetch,
    handlePreset,
  } = useUsageRange()

  // ADR-0041: the card-hour window rule is metered-only (operator-roster gated)
  // — non-operators never see it. Fail closed while loading/errored.
  const meteredAllowedQ = useOrgQuery(deploymentsKeys.meteredEligibility, (orgId) => fetchMeteredEligibility(orgId))
  const meteredAllowed = meteredAllowedQ.data ?? false

  // The tenant price surface (ADR-0041 Track B): the published package list,
  // priced by the backend's own purchase path — the figure shown here is the
  // figure a purchase debits. Operators read the internal card-hour ledger
  // instead, so the read stays off for them.
  //
  // SCOPE (map #40 Out of scope + #41 + #47 §五): this is the BILLING band
  // row, which this round does not own. The deploy wizard's price surface is
  // the quote, not this list.
  const packagesQ = useOrgQuery(
    deploymentsKeys.reservedPackages({ gpuCount: 1 }),
    (orgId) => fetchReservedPackages(orgId, { gpuCount: 1 }),
    { enabled: !meteredAllowed },
  )
  const packagePriceCents = new Map(
    (packagesQ.data?.packages ?? []).map((p) => [`${p.gpuBand}\u0000${p.duration}`, p.priceCents]),
  )
  const packageBands = [...new Set((packagesQ.data?.packages ?? []).map((p) => p.gpuBand))]
  const packageRows = packageBands.map((band) => ({
    band,
    cells: RESERVED_PACKAGE_DURATIONS.map((duration) => {
      const cents = packagePriceCents.get(`${band}\u0000${duration}`)
      return cents === undefined ? '—' : formatPrice(cents / 100, { locale })
    }),
  }))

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

  if (orgGuard.state !== 'ready')
    return (
      <BlueprintShell>
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader titleKey="billing.title" descriptionKey="billing.description" />
        </div>
        {orgGuard.node}
      </BlueprintShell>
    )

  // Reference rows. Operators see the internal card-hour ledger (ADR-0036
  // rate card, demoted by ADR-0041); every tenant sees the reserved package
  // table plus the storage line (not a card-hour rate).
  const pricingTiers = [
    // ADR-0041: the card-hour band rates are the internal cost ledger, not a
    // customer-facing unit — the band rows are operator-gated (band rows only;
    // the storage line is not card-hour and stays for every tenant).
    ...(meteredAllowed
      ? GPU_BAND_ORDER.map((key) => ({
          title: key,
          description: t(`pricing.desc.${key}`),
          price: formatPrice(GPU_BANDS[key].rateCnyPerCardHour, { locale }),
          period: t('pricing.rateUnit'),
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
      {/* header strip */}
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        <PageHeader
          titleKey="billing.title"
          descriptionKey="billing.headerDescription"
        />
      </div>

      {/* Wallet hero — "do I have balance / how do I top up" is the first
          billing question, so the prepaid balance and its top-up CTAs open the
          page instead of sitting under the static rate card. The referral +
          first-top-up offer rides beside it: both are wallet economics. */}
      <div className="border-b border-enterprise-border">
        <WalletCard />
        <ReferralCard />
      </div>

      {/* filter strip — committed date range + presets; scopes the usage
          surface below and the inference lines at the bottom */}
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

      {/* Usage — the ONE canonical surface: inference/training/storage
          aggregates for the committed range. The retired hero strip and the
          NumberedRow quick-refs re-rendered these same three numbers; each
          metric now appears exactly once, inside UsageBlock. */}
      <div className="border-b border-enterprise-border">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-sm font-semibold text-enterprise-text">{t('billing.usageTitle')}</span>
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">
              {formatDateLocale(range.from, locale)} – {formatDateLocale(range.to, locale)}
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={handleCopyTotal} className="text-xs">
            {t('billing.copyTotal')}
          </Button>
        </div>
        <BlueprintGrid cols={3} className="gap-px bg-enterprise-border border-0">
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
        <div className="border-t border-enterprise-border bg-enterprise-raised px-4 py-2 text-xs text-enterprise-muted">
          {t('billing.billingCurrency', { footnote: t('billing.priceFootnote') })}
        </div>
      </div>

      {/* Estimate — diagnostics weight (dashed, no shadow) */}
      <TerminalCard title={t('billing.estimate.title')} subtitle={t('billing.estimate.subtitle')} padded={true} className="border-0 border-dashed border-b border-enterprise-border bg-enterprise-raised">
        <EstimateBox />
      </TerminalCard>

      {/* Pricing tiers — static rate card; reference that backs the estimate,
          not a task, so it sits below the interactive surfaces */}
      <div className="border-b border-enterprise-border">
      <BlueprintGrid cols={1} className="gap-px bg-enterprise-border border-0">
        <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-sm font-semibold text-enterprise-text">
            {t('billing.pricingTiersTitle')}
          </div>
          <div>
            {!meteredAllowed && packageRows.length > 0 ? (
              // Tenant price list (ADR-0041 Track B): band × duration, priced
              // by the backend's purchase path (1 card). No unit rate appears —
              // the cell IS the all-inclusive package price.
              //
              // SCOPE (map #40 Out of scope + #41 + #47 §五): this table is the
              // BILLING band row, which this round does not own. The DEPLOY
              // path's price surface is the quote (deploy wizard), not this.
              <table className="w-full text-sm">
                <caption className="px-4 py-2 text-left font-normal text-enterprise-muted">{t('pricing.packagesNote')}</caption>
                <thead>
                  <tr className="text-enterprise-muted">
                    <th scope="col" className="px-4 pb-2 text-left font-medium">{t('pricing.bandColumn')}</th>
                    {RESERVED_PACKAGE_DURATIONS.map((d) => (
                      <th key={d} scope="col" className="whitespace-nowrap px-4 pb-2 text-right font-medium">{t(`pricing.duration.${d}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {packageRows.map((row) => (
                    <tr key={row.band} className="border-t border-enterprise-border">
                      <th scope="row" className="px-4 py-2 text-left font-sans font-normal text-enterprise-text">
                        {row.band} <span className="text-enterprise-muted">{t('pricing.perCard')}</span>
                      </th>
                      {row.cells.map((cell, i) => (
                        <td key={RESERVED_PACKAGE_DURATIONS[i]} className="px-4 py-2 text-right text-enterprise-text">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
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
            <span className="mt-1 block">{meteredAllowed ? t('pricing.billingRule') : t('pricing.packageRule')}</span>
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>
      </div>

      {/* Invoices (发票) — product invoicing module /billing/invoice-requests */}
      <div className="border-b border-enterprise-border">
        <InvoicesCard />
      </div>

      {/* Raw lines — the lowest-frequency reconcile surfaces; each card
          collapses behind its own summary row (progressive disclosure,
          mounted so the queries still run) */}
      <div className="border-b border-enterprise-border">
        <InferenceLinesCard rangeFrom={range.from} rangeTo={range.to} />
      </div>
      <div className="border-b border-enterprise-border">
        <EvalChargesCard />
      </div>
      </div>
    </BlueprintShell>
  )
}
