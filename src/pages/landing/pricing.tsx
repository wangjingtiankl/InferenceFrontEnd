import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Scale, Server, SlidersHorizontal } from 'lucide-react'
import { motion } from 'motion/react'
import { PublicLink } from '@/components/PublicLink'
import { Label, Select } from '@/components/ui/input'
import { formatCnyWhole } from '@/lib/format'
import {
  PUBLIC_CONCURRENCY_LADDER, PUBLIC_CONTEXT_LADDER, PUBLIC_RATE_CARD_PUBLISHED_AT,
  PUBLIC_SIZE_LADDER, PUBLIC_TABLE_ASSUMPTION, PUBLIC_TIER_ORDER,
  publicPriceCents, publicSizeIntervals, publicTableStartingRow,
  type PublicTier, type PublicTierPrice,
} from '@/lib/publicRateCard'
import { SectionHeader, useHeadReveal } from './chrome'
import { EASE_EDITORIAL, SPRING_FLUID, SPRING_SNAPPY, SpotlightFrame } from './fx/primitives'
import { TierSavingsStrip } from './PricingCharts'
import { TrialBudget } from './trialBudget'
import { sectionIndex, type ContactInquiry } from './content'
import {
  CALC_ENTRY_STATE, type CalculatorEntryState, eyebrowLabel,
  landingFrame, landingSectionAlt, onCalcEntryClick, primaryBtn, tierTrack, usePrimaryCta,
} from './shared'

function cellPrice(prices: PublicTierPrice[], tier: PublicTier): number | null {
  const cents = prices.find((p) => p.tier === tier)?.cents
  return cents === undefined ? null : cents / 100
}

const DEFAULT_TIER: PublicTier = 'day'

function TierPriceList({
  tier,
  onTierChange,
  highlightedSizeB,
  onSelectSize,
}: {
  tier: PublicTier
  onTierChange: (tier: PublicTier) => void
  highlightedSizeB: number | null
  onSelectSize?: (sizeB: number) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const { ref: listRef, inView: listInView } = useHeadReveal()
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const intervals = publicSizeIntervals()
  const starting = publicTableStartingRow()
  const maxTierPrice = Math.max(1, ...intervals.map((interval) => cellPrice(interval.prices, tier) ?? 0))
  const matchedMaxSizeB =
    highlightedSizeB === null ? null : (intervals.find((interval) => interval.maxSizeB >= highlightedSizeB)?.maxSizeB ?? null)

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
    onTierChange(next)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <>
      <div role="tablist" aria-label={String(t('landing.pricing.tierPicker'))} className={tierTrack}>
        {PUBLIC_TIER_ORDER.map((option, index) => {
          const selected = option === tier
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
              className={`relative inline-flex h-9 min-h-[44px] items-center justify-center rounded-none px-2 font-sans text-xs tracking-wide transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-surface motion-reduce:transition-none sm:min-h-0 ${selected ? 'font-semibold text-enterprise-text' : 'font-medium text-enterprise-muted hover:text-enterprise-text'}`}
              onClick={() => onTierChange(option)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
            >
              {selected ? (
                <motion.span layoutId="pricing-tier-pill" transition={SPRING_SNAPPY} aria-hidden="true" className="absolute inset-0 border-b-2 border-b-enterprise-indigo bg-enterprise-raised" />
              ) : null}
              <span className="relative z-10">{String(t(`landing.pricing.tier.${option}`))}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-3.5 border-b border-enterprise-border pb-3 font-sans text-xs leading-5 text-enterprise-subtle">
        <p>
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
      </div>

      <div ref={listRef} role="tabpanel" id="pricing-price-list" aria-labelledby={`pricing-tier-${tier}`} className="mt-3 flex flex-1 flex-col">
        <ul className="flex flex-1 flex-col justify-between">
          {intervals.map((interval, index) => {
            const price = cellPrice(interval.prices, tier)
            const active = matchedMaxSizeB === interval.maxSizeB
            const isPriced = price !== null
            return (
              <li
                key={interval.maxSizeB}
                onClick={isPriced ? () => onSelectSize?.(interval.maxSizeB) : undefined}
                className={`relative flex flex-1 items-center gap-4 transition-colors duration-fast ${index === 0 ? '' : 'border-t border-enterprise-border'} ${active ? 'bg-enterprise-indigo/10 px-4 py-3.5' : isPriced ? 'cursor-pointer px-4 py-3.5 hover:bg-enterprise-raised/50' : 'px-4 py-3 hover:bg-enterprise-raised/40'}`}
              >
                <span className={`w-14 shrink-0 font-mono ${active ? 'text-base font-semibold text-enterprise-indigo' : isPriced ? 'text-base font-semibold text-enterprise-text' : 'text-xs text-enterprise-subtle'}`}>
                  {`≤${interval.maxSizeB}B`}
                </span>
                {active ? (
                  <motion.span layoutId="pricing-row-rail" transition={SPRING_SNAPPY} aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-[2px] bg-enterprise-indigo" />
                ) : null}
                {price === null ? (
                  <span aria-hidden="true" className="min-w-4 flex-1 border-b border-dotted border-enterprise-border" />
                ) : (
                  <div aria-hidden="true" className="flex h-[3px] min-w-8 flex-1 items-center rounded-none bg-enterprise-border/60">
                    <motion.div
                      initial={false}
                      animate={{ width: listInView ? `${Math.max(14, Math.round((price / maxTierPrice) * 100))}%` : '0%' }}
                      transition={{ ...SPRING_FLUID, delay: index * 0.05 }}
                      className={`h-full rounded-none ${active ? 'ldg-bar-indigo ldg-bar-sheen relative' : 'bg-enterprise-dim/80'}`}
                    />
                  </div>
                )}
                {price === null ? (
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
                    className="font-mono text-xs text-enterprise-muted transition-colors duration-fast hover:text-enterprise-indigo hover:underline hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                  >
                    {String(t('landing.pricing.onDemand'))}
                  </PublicLink>
                ) : (
                  <>
                    <span className="sr-only">{String(t(`landing.pricing.tier.${tier}`))} </span>
                    <motion.span
                      key={`${tier}-${price}`}
                      initial={{ opacity: 0.35, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                      className="font-mono text-2xl font-semibold tabular-nums text-enterprise-text sm:text-3xl"
                    >
                      {formatCnyWhole(price, { locale })}
                    </motion.span>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}

function PerUseSummary() {
  const { t } = useTranslation()
  const items = [
    { key: 'training' as const, index: '02', Icon: SlidersHorizontal, accentBadge: true },
    { key: 'eval' as const, index: '03', Icon: Scale, accentBadge: false },
  ]
  return (
    <div className="grid divide-y divide-enterprise-border border-t border-enterprise-border bg-enterprise-bg/50 md:grid-cols-2 md:divide-x md:divide-y-0">
      {items.map(({ key: cardKey, index, Icon, accentBadge }) => {
        const p = (suffix: string) => t(`landing.pricing.perUse.${cardKey}.${suffix}`)
        return (
          <div key={cardKey} className="group flex min-w-0 flex-col justify-between p-5 transition-colors duration-fast hover:bg-enterprise-raised/30 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-mono text-xs text-enterprise-subtle">
                  <span className="font-semibold tabular-nums text-enterprise-indigo">{index}</span>
                  <Icon
                    className="h-3.5 w-3.5 shrink-0 text-enterprise-indigo transition-transform duration-fast group-hover:scale-110 motion-reduce:transform-none"
                    aria-hidden="true"
                  />
                  <span className="font-sans text-xs font-semibold text-enterprise-text">{p('eyebrow')}</span>
                </span>
                <span
                  className={`border px-2 py-0.5 font-mono text-[11px] ${
                    accentBadge
                      ? 'border-enterprise-indigo/35 bg-enterprise-indigo/10 text-enterprise-indigo'
                      : 'border-enterprise-border bg-enterprise-surface text-enterprise-muted'
                  }`}
                >
                  {p('unitNote')}
                </span>
              </div>
              <div className="mt-3.5 font-mono text-2xl font-semibold tracking-tight text-enterprise-text sm:text-3xl">
                {p('unit')}
              </div>
              <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                {p('desc')}
              </p>
            </div>
            <p className="mt-3.5 border-t border-enterprise-border/70 pt-2.5 font-mono text-xs text-enterprise-subtle">
              {p('note')}
            </p>
          </div>
        )
      })}
    </div>
  )
}

function QuickQuote({
  tier,
  onTierChange,
  modelSizeB,
  onModelSizeChange,
  contextTokens,
  onContextChange,
  peakConcurrency,
  onConcurrencyChange,
  onOpenContact,
}: {
  tier: PublicTier
  onTierChange: (tier: PublicTier) => void
  modelSizeB: number
  onModelSizeChange: (size: number) => void
  contextTokens: number
  onContextChange: (context: number) => void
  peakConcurrency: number
  onConcurrencyChange: (concurrency: number) => void
  onOpenContact: (inquiry?: ContactInquiry) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const cta = usePrimaryCta()
  const cents = publicPriceCents({ modelSizeB, contextTokens, peakConcurrency }, tier)
  const pricedContexts = PUBLIC_CONTEXT_LADDER.filter(
    (context) => publicPriceCents({ modelSizeB, contextTokens: context, peakConcurrency }, tier) !== undefined,
  )
  const customContexts = PUBLIC_CONTEXT_LADDER.filter(
    (context) => publicPriceCents({ modelSizeB, contextTokens: context, peakConcurrency }, tier) === undefined,
  )
  const standardConcurrencies = PUBLIC_CONCURRENCY_LADDER.filter(
    (concurrency) => publicPriceCents({ modelSizeB, contextTokens, peakConcurrency: concurrency }, tier) !== undefined,
  )
  const highConcurrencies = PUBLIC_CONCURRENCY_LADDER.filter(
    (concurrency) => publicPriceCents({ modelSizeB, contextTokens, peakConcurrency: concurrency }, tier) === undefined,
  )
  const calcState: CalculatorEntryState = {
    ...CALC_ENTRY_STATE,
    workload: { modelSizeB, contextTokens, peakConcurrency },
    tier,
  }

  const ladderPct = (ladder: readonly number[], val: number) => {
    const idx = ladder.indexOf(val)
    return idx < 0 ? 100 : Math.round(((idx + 1) / ladder.length) * 100)
  }
  const gauges = [
    ladderPct(PUBLIC_SIZE_LADDER, modelSizeB),
    ladderPct(PUBLIC_CONTEXT_LADDER, contextTokens),
    ladderPct(PUBLIC_CONCURRENCY_LADDER, peakConcurrency),
  ]

  return (
    <div className="flex h-full flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="border-b border-enterprise-border pb-3">
          <div className="flex items-center justify-between gap-2">
            <p className={eyebrowLabel}>{t('landing.pricing.quickQuote.title')}</p>
            <span className="font-mono text-xs tabular-nums text-enterprise-indigo">
              {`${modelSizeB}B · ${contextTokens / 1024}K · ${peakConcurrency}×`}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-1.5" aria-hidden="true">
            {gauges.map((pct, i) => (
              <div key={i} className="h-[2px] w-full bg-enterprise-border/80">
                <motion.div
                  initial={false}
                  animate={{ width: `${pct}%` }}
                  transition={SPRING_FLUID}
                  className={`h-full ${cents === undefined ? 'bg-enterprise-muted' : 'ldg-bar-indigo'}`}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="quick-model-size">{t('landing.pricing.quickQuote.modelSize')}</Label>
            <Select id="quick-model-size" value={modelSizeB} onChange={(event) => onModelSizeChange(Number(event.target.value))} className="mt-1 rounded-none">
              {PUBLIC_SIZE_LADDER.map((size) => <option key={size} value={size}>{`${size}B`}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="quick-context">{t('landing.pricing.quickQuote.context')}</Label>
            <Select id="quick-context" value={contextTokens} onChange={(event) => onContextChange(Number(event.target.value))} className="mt-1 rounded-none">
              {pricedContexts.length > 0 ? (
                <optgroup label={String(t('landing.pricing.quickQuote.groupPriced'))}>
                  {pricedContexts.map((context) => <option key={context} value={context}>{`${context / 1024}K`}</option>)}
                </optgroup>
              ) : null}
              {customContexts.length > 0 ? (
                <optgroup label={String(t('landing.pricing.quickQuote.groupOnDemand'))}>
                  {customContexts.map((context) => <option key={context} value={context}>{`${context / 1024}K`}</option>)}
                </optgroup>
              ) : null}
            </Select>
          </div>
          <div>
            <Label htmlFor="quick-concurrency">{t('landing.pricing.quickQuote.concurrency')}</Label>
            <Select id="quick-concurrency" value={peakConcurrency} onChange={(event) => onConcurrencyChange(Number(event.target.value))} className="mt-1 rounded-none">
              {standardConcurrencies.length > 0 ? (
                <optgroup label={String(t('landing.pricing.quickQuote.groupPriced'))}>
                  {standardConcurrencies.map((concurrency) => <option key={concurrency} value={concurrency}>{concurrency}</option>)}
                </optgroup>
              ) : null}
              {highConcurrencies.length > 0 ? (
                <optgroup label={String(t('landing.pricing.quickQuote.groupOnDemand'))}>
                  {highConcurrencies.map((concurrency) => <option key={concurrency} value={concurrency}>{concurrency}</option>)}
                </optgroup>
              ) : null}
            </Select>
          </div>
          <div>
            <Label htmlFor="quick-term">{t('landing.pricing.quickQuote.term')}</Label>
            <Select id="quick-term" value={tier} onChange={(event) => onTierChange(event.target.value as PublicTier)} className="mt-1 rounded-none">
              {PUBLIC_TIER_ORDER.map((option) => <option key={option} value={option}>{t(`landing.pricing.tier.${option}`)}</option>)}
            </Select>
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-enterprise-border pt-4">
        <div
          key={`quote-box-${modelSizeB}-${contextTokens}-${peakConcurrency}-${tier}`}
          aria-live="polite"
          className="ldg-quote-flash flex items-baseline justify-between gap-3 border border-enterprise-border bg-enterprise-bg px-4 py-3.5"
        >
          <p className="font-sans text-xs text-enterprise-subtle">{t('landing.pricing.quickQuote.result')}</p>
          <motion.p
            key={`${modelSizeB}-${contextTokens}-${peakConcurrency}-${tier}`}
            initial={{ opacity: 0.35, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
            className={`font-mono font-semibold tabular-nums ${cents === undefined ? 'text-sm text-enterprise-text' : 'text-3xl text-enterprise-indigo'}`}
          >
            {cents === undefined ? t('landing.pricing.quickQuote.unavailable') : formatCnyWhole(cents / 100, { locale })}
          </motion.p>
        </div>
        <div className="mt-4 space-y-2">
          {cents === undefined || cta.closed ? (
            <button
              type="button"
              onClick={() => onOpenContact({ modelSizeB, contextTokens, peakConcurrency, tier, track: 'selfServe' })}
              className={`${primaryBtn} w-full`}
            >
              {t('landing.pricing.quickQuote.contactCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </button>
          ) : (
            <PublicLink to={cta.to} onClick={cta.onClick} className={`${primaryBtn} w-full`}>
              {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </PublicLink>
          )}
          <PublicLink
            to="/calculator"
            state={calcState}
            onClick={onCalcEntryClick('calculator_click_pricing')}
            className="flex w-full items-center justify-center gap-1 py-1 font-sans text-xs font-medium text-enterprise-muted underline decoration-enterprise-dim underline-offset-4 transition-colors duration-fast hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {t('landing.pricing.quickQuote.openCalculator')} <span aria-hidden="true">→</span>
          </PublicLink>
        </div>
      </div>
    </div>
  )
}

export function PricingSection({ onOpenContact }: { onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const [tier, setTier] = useState<PublicTier>(DEFAULT_TIER)
  const startingWorkload = publicTableStartingRow()?.workload
  const [modelSizeB, setModelSizeB] = useState<number>(() => startingWorkload?.modelSizeB ?? PUBLIC_SIZE_LADDER[0]!)
  const [contextTokens, setContextTokens] = useState<number>(() => startingWorkload?.contextTokens ?? PUBLIC_TABLE_ASSUMPTION.contextTokens)
  const [peakConcurrency, setPeakConcurrency] = useState<number>(() => startingWorkload?.peakConcurrency ?? PUBLIC_TABLE_ASSUMPTION.peakConcurrency)
  const matchesTableAssumption =
    contextTokens === PUBLIC_TABLE_ASSUMPTION.contextTokens &&
    peakConcurrency === PUBLIC_TABLE_ASSUMPTION.peakConcurrency
  return (
    <section id="pricing" aria-labelledby="pricing-title" className={landingSectionAlt}>
      <div className={landingFrame}>
        <SectionHeader
          eyebrow={String(t('landing.pricing.eyebrow'))}
          index={sectionIndex('pricing')}
          title={String(t('landing.pricing.title'))}
          subtitle={String(t('landing.pricing.subtitle'))}
          titleId="pricing-title"
        />

        <TrialBudget onOpenContact={onOpenContact} className="mt-10" />

        <SpotlightFrame id="cloud-pricing" className="landing-panel mt-10 scroll-mt-24 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-enterprise-border bg-enterprise-bg px-5 py-3.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs font-semibold tabular-nums text-enterprise-indigo">01</span>
              <Server className="h-3.5 w-3.5 shrink-0 text-enterprise-indigo" aria-hidden="true" />
              <h3 className="font-sans text-sm font-semibold text-enterprise-text">
                {t('landing.pricing.serving.title')}
              </h3>
              <span className="border border-enterprise-indigo/35 bg-enterprise-indigo/10 px-2 py-0.5 font-mono text-[11px] text-enterprise-indigo">
                {t('landing.pricing.serving.unit')}
              </span>
              <span className="border border-enterprise-border bg-enterprise-surface px-2 py-0.5 font-mono text-[11px] text-enterprise-muted">
                {t('landing.pricing.serving.optional')}
              </span>
            </div>
            <p className="font-sans text-xs leading-5 text-enterprise-subtle">
              {t('landing.pricing.serving.subtitle')}
            </p>
          </div>
          <div className="grid divide-y divide-enterprise-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="flex min-w-0 flex-col p-5 sm:p-6 lg:col-span-7">
              <TierPriceList
                tier={tier}
                onTierChange={setTier}
                highlightedSizeB={matchesTableAssumption ? modelSizeB : null}
                onSelectSize={(sizeB) => {
                  const chosen = PUBLIC_SIZE_LADDER.find((s) => s === sizeB) ?? PUBLIC_SIZE_LADDER.find((s) => s <= sizeB)
                  if (chosen === undefined) return
                  setModelSizeB(chosen)
                  setContextTokens(PUBLIC_TABLE_ASSUMPTION.contextTokens)
                  setPeakConcurrency(PUBLIC_TABLE_ASSUMPTION.peakConcurrency)
                }}
              />
              <TierSavingsStrip
                tier={tier}
                workload={{ modelSizeB, contextTokens, peakConcurrency }}
                locale={locale}
              />
              <p className="mt-3 font-sans text-xs leading-5 text-enterprise-subtle">
                {t('landing.pricing.tableNote')}
              </p>
            </div>

            <div className="min-w-0 bg-enterprise-bg/40 lg:col-span-5">
              <QuickQuote
                tier={tier}
                onTierChange={setTier}
                modelSizeB={modelSizeB}
                onModelSizeChange={setModelSizeB}
                contextTokens={contextTokens}
                onContextChange={setContextTokens}
                peakConcurrency={peakConcurrency}
                onConcurrencyChange={setPeakConcurrency}
                onOpenContact={onOpenContact}
              />
            </div>
          </div>

          <PerUseSummary />
          <p className="border-t border-enterprise-border px-5 py-3.5 font-sans text-xs leading-5 text-enterprise-muted sm:px-6">
            {t('landing.pricing.costSplit')}
          </p>
        </SpotlightFrame>

        <div className="mt-5 flex flex-col gap-2 text-xs leading-5 text-enterprise-subtle sm:flex-row sm:items-center sm:justify-between">
          <p className="font-sans">{t('landing.pricing.invoice')}</p>
          <PublicLink
            to="/enterprise#delivery"
            className="font-mono text-xs font-medium text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 transition-colors duration-fast hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {t('landing.pricing.deliveryLink')} →
          </PublicLink>
        </div>
      </div>
    </section>
  )
}
