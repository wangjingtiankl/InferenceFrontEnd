import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Scale, Server, SlidersHorizontal } from 'lucide-react'
import { motion } from 'motion/react'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import {
  PUBLIC_RATE_CARD_PUBLISHED_AT,
  PUBLIC_TABLE_ASSUMPTION,
  PUBLIC_TIER_ORDER,
  publicSizeIntervals,
  publicTableStartingRow,
  publicTierPrices,
  type PublicTier,
  type PublicTierPrice,
} from '@/lib/publicRateCard'
import { TierSavingsStrip } from '../PricingCharts'
import { sectionIndex, type ContactInquiry } from '../content'
import { RollingNumber, SPRING_FLUID, SPRING_SNAPPY } from '../fx/primitives'
import { CALC_ENTRY_STATE, type CalculatorEntryState, onCalcEntryClick } from '../shared'
import { MobileSectionHead, mobileFrame } from './MobilePrimitives'
import { TrialBudget } from '../trialBudget'

const TIER_DAYS: Record<PublicTier, number> = {
  day: 1,
  week: 7,
  month: 30,
  quarter: 90,
}

function cellPrice(prices: PublicTierPrice[], tier: PublicTier): number | null {
  const cents = prices.find((p) => p.tier === tier)?.cents
  return cents === undefined ? null : cents / 100
}

export function MobilePricing({
  onOpenContact,
  onSelectionChange,
}: {
  onOpenContact: (inquiry?: ContactInquiry) => void
  onSelectionChange?: (modelSizeB: number, tier: PublicTier) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const [tier, setTier] = useState<PublicTier>('day')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const intervals = publicSizeIntervals()
  const pricedIntervals = intervals.filter((interval) => cellPrice(interval.prices, tier) !== null)
  const onDemandIntervals = intervals.filter((interval) => cellPrice(interval.prices, tier) === null)
  const starting = publicTableStartingRow()
  const defaultSizeB = starting?.workload.modelSizeB ?? intervals.find((i) => i.prices.length > 0)?.maxSizeB ?? 7
  const [selectedSizeB, setSelectedSizeB] = useState<number>(defaultSizeB)
  const maxTierPrice = Math.max(1, ...intervals.map((interval) => cellPrice(interval.prices, tier) ?? 0))

  const selectedWorkload = {
    modelSizeB: selectedSizeB,
    contextTokens: PUBLIC_TABLE_ASSUMPTION.contextTokens,
    peakConcurrency: PUBLIC_TABLE_ASSUMPTION.peakConcurrency,
  }

  const directPrices = publicTierPrices(selectedWorkload)
  const savingsSource = directPrices.length > 0 ? directPrices : (starting?.prices ?? [])
  const dayBase = savingsSource.find((p) => p.tier === 'day')?.cents ?? 0
  const tierSavePct = (option: PublicTier): number => {
    if (option === 'day' || dayBase <= 0) return 0
    const found = savingsSource.find((p) => p.tier === option)
    if (!found) return 0
    return Math.max(0, Math.round((1 - found.cents / TIER_DAYS[option] / dayBase) * 100))
  }

  const selectTier = (next: PublicTier) => {
    setTier(next)
    onSelectionChange?.(selectedSizeB, next)
  }

  const selectSize = (nextSizeB: number) => {
    setSelectedSizeB(nextSizeB)
    onSelectionChange?.(nextSizeB, tier)
  }

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = PUBLIC_TIER_ORDER.length - 1
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = index === last ? 0 : index + 1
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = index === 0 ? last : index - 1
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = last
    if (nextIndex === null) return
    event.preventDefault()
    const next = PUBLIC_TIER_ORDER[nextIndex]
    if (!next) return
    selectTier(next)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-title"
      className="landing-section-alt scroll-mt-14 border-b border-enterprise-border py-16"
    >
      <div className={mobileFrame}>
        <MobileSectionHead
          index={sectionIndex('pricing')}
          eyebrow={String(t('landing.pricing.eyebrow'))}
          title={String(t('landing.pricing.title'))}
          subtitle={String(t('landing.pricing.subtitle'))}
          titleId="pricing-title"
        />

        <TrialBudget onOpenContact={onOpenContact} className="mt-8" />

        <div id="cloud-pricing" className="mt-10 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <span className="inline-flex items-center gap-2 font-mono text-xs text-enterprise-indigo">
              <span className="font-semibold tabular-nums">01</span>
              <Server className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-sans font-semibold text-enterprise-text">
                {t('landing.pricing.serving.title')}
              </span>
            </span>
            <span className="font-mono text-xs text-enterprise-subtle">
              {t('landing.pricing.serving.optional')} · {t('landing.pricing.serving.unit')}
            </span>
          </div>

          <div
            role="tablist"
            aria-label={String(t('landing.pricing.tierPicker'))}
            className="grid grid-cols-4 gap-1 border border-enterprise-border bg-enterprise-bg p-1"
          >
            {PUBLIC_TIER_ORDER.map((option, index) => {
              const selected = option === tier
              const save = tierSavePct(option)
              return (
                <button
                  key={option}
                  ref={(node) => { tabRefs.current[index] = node }}
                  type="button"
                  role="tab"
                  id={`pricing-tier-${option}`}
                  aria-selected={selected}
                  aria-controls="pricing-price-list"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectTier(option)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                  className={`relative flex min-h-[50px] flex-col items-center justify-center gap-0.5 py-1.5 font-sans text-xs tracking-wide transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${
                    selected ? 'font-semibold text-enterprise-text' : 'font-medium text-enterprise-subtle'
                  }`}
                >
                  {selected ? (
                    <motion.span
                      layoutId="mobile-pricing-tier-pill"
                      transition={SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 border border-enterprise-indigo/55 bg-enterprise-surface shadow-hairline"
                    />
                  ) : null}
                  <span className="relative z-10">{String(t(`landing.pricing.tier.${option}`))}</span>
                  <span
                    className={`relative z-10 font-mono text-[10px] font-medium tabular-nums leading-none ${
                      save > 0
                        ? selected
                          ? 'text-enterprise-success'
                          : 'text-enterprise-success/80'
                        : 'text-enterprise-subtle'
                    }`}
                  >
                    {save > 0 ? t('landing.mobile.saveBadge', { pct: save }) : t('landing.mobile.tierBaseTag')}
                  </span>
                </button>
              )
            })}
          </div>

          <p className="pt-3 font-sans text-xs leading-5 text-enterprise-subtle">
            {t('landing.pricing.publishedAt', { date: PUBLIC_RATE_CARD_PUBLISHED_AT })}
            {' · '}
            {t('landing.pricing.assumptionNote', {
              context: `${PUBLIC_TABLE_ASSUMPTION.contextTokens / 1024}K`,
              concurrency: PUBLIC_TABLE_ASSUMPTION.peakConcurrency,
              starting:
                starting === null
                  ? ''
                  : String(
                      t('landing.pricing.startingWorkload', {
                        size: starting.workload.modelSizeB,
                        context: `${starting.workload.contextTokens / 1024}K`,
                        concurrency: starting.workload.peakConcurrency,
                      }),
                    ),
            })}
          </p>

          <div role="tabpanel" id="pricing-price-list" aria-labelledby={`pricing-tier-${tier}`} className="mt-4">
            <p className="mb-2 font-mono text-[11px] text-enterprise-subtle">
              {t('landing.mobile.selectedSizeHint')}
            </p>
            <ul className="divide-y divide-enterprise-border border border-enterprise-border bg-enterprise-bg/45">
              {pricedIntervals.map((interval) => {
                const price = cellPrice(interval.prices, tier)!
                const isSelected = interval.maxSizeB === selectedSizeB
                const pct = Math.max(14, Math.round((price / maxTierPrice) * 100))
                return (
                  <li key={interval.maxSizeB} className={isSelected ? 'ldg-m-row-selected' : undefined}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => selectSize(interval.maxSizeB)}
                      className="flex min-h-[62px] w-full items-center gap-3 px-3 py-4 text-left transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo"
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center border transition-colors duration-fast ${
                          isSelected ? 'border-enterprise-indigo bg-enterprise-indigo/15' : 'border-enterprise-border-strong'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 transition-opacity duration-fast ${isSelected ? 'bg-enterprise-indigo opacity-100' : 'opacity-0'}`} />
                      </span>
                      <span className={`w-14 shrink-0 font-mono text-base font-semibold ${isSelected ? 'text-enterprise-indigo' : 'text-enterprise-text'}`}>
                        {`≤${interval.maxSizeB}B`}
                      </span>
                      <div aria-hidden="true" className="h-[3px] min-w-6 flex-1 bg-enterprise-border/65">
                        <motion.div
                          initial={false}
                          animate={{ width: `${pct}%` }}
                          transition={SPRING_FLUID}
                          className={`h-full ${isSelected ? 'ldg-bar-indigo ldg-bar-sheen relative' : 'bg-enterprise-dim/90'}`}
                        />
                      </div>
                      <span className="inline-flex shrink-0 items-baseline gap-0.5 font-mono leading-none tabular-nums text-enterprise-text">
                        <span className="text-[25px] font-semibold">
                          <RollingNumber value={price} format={(n) => formatCnyWhole(Math.round(n), { locale })} />
                        </span>
                        <span className="font-sans text-[11px] font-medium text-enterprise-subtle">
                          {t('landing.mobile.startingTag')}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            {onDemandIntervals.length > 0 ? (
              <div className="mt-2.5 border border-dashed border-enterprise-border-strong bg-enterprise-bg/35 px-3 py-2.5">
                <div className="font-mono text-[10px] tracking-wide text-enterprise-subtle">
                  {t('landing.mobile.onDemandGroup')}
                </div>
                <ul className="mt-1.5 divide-y divide-enterprise-border/60">
                  {onDemandIntervals.map((interval) => (
                    <li key={interval.maxSizeB} className="flex items-center justify-between gap-3 py-2">
                      <span className="font-mono text-xs font-medium text-enterprise-muted">
                        {`≤${interval.maxSizeB}B`}
                      </span>
                      <span aria-hidden="true" className="min-w-4 flex-1 border-b border-dotted border-enterprise-border-strong/80" />
                      <PublicLink
                        to="/calculator"
                        state={{
                          ...CALC_ENTRY_STATE,
                          workload: {
                            modelSizeB: interval.maxSizeB,
                            contextTokens: PUBLIC_TABLE_ASSUMPTION.contextTokens,
                            peakConcurrency: PUBLIC_TABLE_ASSUMPTION.peakConcurrency,
                          },
                          tier,
                        } satisfies CalculatorEntryState}
                        onClick={onCalcEntryClick('calculator_click_pricing')}
                        className="shrink-0 font-mono text-xs text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                      >
                        {String(t('landing.pricing.onDemand'))}
                      </PublicLink>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <TierSavingsStrip tier={tier} workload={selectedWorkload} locale={locale} />
          </div>

          <p className="mt-3 font-sans text-xs leading-5 text-enterprise-subtle">
            {t('landing.pricing.tableNote')}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 pt-2">
            {([
              { key: 'training' as const, index: '02', Icon: SlidersHorizontal },
              { key: 'eval' as const, index: '03', Icon: Scale },
            ]).map(({ key: cardKey, index, Icon }) => (
              <div key={cardKey} className="ldg-m-slab min-w-0 border-x border-b border-enterprise-border p-3.5">
                <div className="inline-flex items-center gap-1.5 font-mono text-xs text-enterprise-subtle">
                  <span className="font-semibold tabular-nums text-enterprise-indigo">{index}</span>
                  <Icon className="h-3.5 w-3.5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                  <span className="font-sans font-medium text-enterprise-text">
                    {t(`landing.pricing.perUse.${cardKey}.eyebrow`)}
                  </span>
                </div>
                <div className="mt-2.5 font-mono text-base font-semibold text-enterprise-text sm:text-lg">
                  {t(`landing.pricing.perUse.${cardKey}.unit`)}
                </div>
                <p className="mt-1 font-sans text-xs leading-5 text-enterprise-muted">
                  {t(`landing.pricing.perUse.${cardKey}.unitNote`)}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-4 border border-enterprise-border bg-enterprise-bg/45 px-3.5 py-3 font-sans text-xs leading-5 text-enterprise-muted">
            {t('landing.pricing.costSplit')}
          </p>

          <div className="mt-7 space-y-2.5">
            <button
              type="button"
              onClick={() =>
                onOpenContact({
                  modelSizeB: selectedSizeB,
                  contextTokens: PUBLIC_TABLE_ASSUMPTION.contextTokens,
                  peakConcurrency: PUBLIC_TABLE_ASSUMPTION.peakConcurrency,
                  tier,
                  track: 'selfServe',
                })
              }
              className="ldg-cta-optical inline-flex h-12 w-full items-center justify-center gap-2 rounded-none bg-enterprise-inverse px-6 text-sm font-semibold text-enterprise-on-inverse transition-all duration-fast hover:opacity-90 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <span>{t('landing.mobile.quoteThisLoad')}</span>
              <span className="font-mono text-xs opacity-80">
                {`· ≤${selectedSizeB}B ${String(t(`landing.pricing.tier.${tier}`))}`}
              </span>
              <span aria-hidden="true">→</span>
            </button>
            <PublicLink
              to="/calculator"
              state={{
                ...CALC_ENTRY_STATE,
                workload: selectedWorkload,
                tier,
              } satisfies CalculatorEntryState}
              onClick={onCalcEntryClick('calculator_click_pricing')}
              className="flex min-h-10 w-full items-center justify-center font-sans text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('landing.pricing.quickQuote.openCalculator')} →
            </PublicLink>
          </div>
        </div>

        <div className="mt-6 space-y-2 text-xs leading-5 text-enterprise-subtle">
          <p className="font-sans">{t('landing.pricing.invoice')}</p>
          <PublicLink
            to="/enterprise#delivery"
            className="inline-block font-mono text-xs font-medium text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {t('landing.pricing.deliveryLink')} →
          </PublicLink>
        </div>
      </div>
    </section>
  )
}
