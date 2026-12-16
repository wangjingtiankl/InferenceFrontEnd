import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { Label, Select } from '@/components/ui/input'
import { formatCnyWhole } from '@/lib/format'
import {
  PUBLIC_CONCURRENCY_LADDER,
  PUBLIC_CONTEXT_LADDER,
  PUBLIC_RATE_CARD_PUBLISHED_AT,
  PUBLIC_SIZE_LADDER,
  PUBLIC_TABLE_ASSUMPTION,
  PUBLIC_TIER_ORDER,
  publicPriceCents,
  publicSizeIntervals,
  publicTableStartingRow,
  type PublicTier,
  type PublicTierPrice,
} from '@/lib/publicRateCard'
import { SectionHeader } from './chrome'
import { sectionIndex, type ContactInquiry } from './content'
import {
  CALC_ENTRY_STATE,
  type CalculatorEntryState,
  eyebrowLabel,
  onCalcEntryClick,
  primaryBtn,
  secondaryBtn,
  sectionShellPapered,
  tierSegment,
  tierSegmentActive,
  tierTrack,
  usePrimaryCta,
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
}: {
  tier: PublicTier
  onTierChange: (tier: PublicTier) => void
  highlightedSizeB: number
}) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const intervals = publicSizeIntervals()
  const starting = publicTableStartingRow()
  const matchedMaxSizeB = intervals.find((interval) => interval.maxSizeB >= highlightedSizeB)?.maxSizeB ?? null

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
              ref={(node) => {
                tabRefs.current[index] = node
              }}
              type="button"
              role="tab"
              id={`pricing-tier-${option}`}
              aria-selected={selected}
              aria-controls="pricing-price-list"
              tabIndex={selected ? 0 : -1}
              className={selected ? tierSegmentActive : tierSegment}
              onClick={() => onTierChange(option)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
            >
              {String(t(`landing.pricing.tier.${option}`))}
            </button>
          )
        })}
      </div>

      <div className="mt-3.5 space-y-1 border-b border-enterprise-border pb-3 font-sans text-xs leading-5 text-enterprise-subtle sm:text-sm sm:leading-6">
        <p>{t('landing.pricing.publishedAt', { date: PUBLIC_RATE_CARD_PUBLISHED_AT })}</p>
        <p>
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

      <div role="tabpanel" id="pricing-price-list" aria-labelledby={`pricing-tier-${tier}`} className="mt-2 flex-1">
        <ul>
          {intervals.map((interval, index) => {
            const price = cellPrice(interval.prices, tier)
            const active = matchedMaxSizeB === interval.maxSizeB
            return (
              <li
                key={interval.maxSizeB}
                className={`flex items-baseline gap-4 px-3 py-2.5 transition-colors duration-fast ${
                  index === 0 ? '' : 'border-t border-enterprise-border'
                } ${active ? 'border-l-2 border-l-enterprise-indigo bg-enterprise-indigo/10' : 'border-l-2 border-l-transparent hover:bg-enterprise-raised/70'}`}
              >
                <span className={`font-mono text-sm ${active ? 'font-semibold text-enterprise-indigo' : 'text-enterprise-muted'}`}>
                  {`≤${interval.maxSizeB}B`}
                </span>
                <span
                  aria-hidden="true"
                  className="min-w-4 flex-1 translate-y-1 border-b border-dotted border-enterprise-border-strong"
                />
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
                    className="font-mono text-sm text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                  >
                    {String(t('landing.pricing.onDemand'))}
                  </PublicLink>
                ) : (
                  <>
                    <span className="sr-only">{String(t(`landing.pricing.tier.${tier}`))} </span>
                    <span
                      key={tier}
                      className="motion-fade font-mono text-lg font-semibold tabular-nums text-enterprise-text sm:text-xl"
                    >
                      {formatCnyWhole(price, { locale })}
                    </span>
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

function PerUseCard({ cardKey }: { cardKey: 'training' | 'eval' }) {
  const { t } = useTranslation()
  const p = (suffix: string) => t(`landing.pricing.perUse.${cardKey}.${suffix}`)
  return (
    <div className="flex min-w-0 flex-col justify-between gap-2 bg-enterprise-bg px-5 py-4 transition-colors duration-fast hover:bg-enterprise-surface sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <span className={eyebrowLabel}>{p('eyebrow')}</span>
          <span className="font-serif text-xl font-semibold tracking-tight text-enterprise-text">{p('unit')}</span>
        </div>
        <span className="font-mono text-xs text-enterprise-indigo">{p('unitNote')}</span>
      </div>
      <p className="text-sm leading-6 text-enterprise-muted">
        {p('desc')} <span className="text-xs text-enterprise-subtle">{p('note')}</span>
      </p>
    </div>
  )
}

function QuickQuote({
  tier,
  onTierChange,
  modelSizeB,
  onModelSizeChange,
  onOpenContact,
}: {
  tier: PublicTier
  onTierChange: (tier: PublicTier) => void
  modelSizeB: number
  onModelSizeChange: (size: number) => void
  onOpenContact: (inquiry?: ContactInquiry) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const cta = usePrimaryCta()
  const starting = publicTableStartingRow()?.workload
  const [contextTokens, setContextTokens] = useState<number>(starting?.contextTokens ?? PUBLIC_CONTEXT_LADDER[0]!)
  const [peakConcurrency, setPeakConcurrency] = useState<number>(starting?.peakConcurrency ?? PUBLIC_CONCURRENCY_LADDER[0]!)
  const cents = publicPriceCents({ modelSizeB, contextTokens, peakConcurrency }, tier)
  const calcState: CalculatorEntryState = {
    ...CALC_ENTRY_STATE,
    workload: { modelSizeB, contextTokens, peakConcurrency },
    tier,
  }

  return (
    <div className="flex h-full flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-enterprise-border pb-3">
          <p className={eyebrowLabel}>{t('landing.pricing.quickQuote.title')}</p>
          <span className="font-mono text-xs tabular-nums text-enterprise-indigo">
            {`${modelSizeB}B · ${contextTokens / 1024}K · ${peakConcurrency}×`}
          </span>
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
            <Select id="quick-context" value={contextTokens} onChange={(event) => setContextTokens(Number(event.target.value))} className="mt-1 rounded-none">
              {PUBLIC_CONTEXT_LADDER.map((context) => <option key={context} value={context}>{`${context / 1024}K`}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="quick-concurrency">{t('landing.pricing.quickQuote.concurrency')}</Label>
            <Select id="quick-concurrency" value={peakConcurrency} onChange={(event) => setPeakConcurrency(Number(event.target.value))} className="mt-1 rounded-none">
              {PUBLIC_CONCURRENCY_LADDER.map((concurrency) => <option key={concurrency} value={concurrency}>{concurrency}</option>)}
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
        <div aria-live="polite" className="flex items-baseline justify-between gap-3">
          <p className="font-sans text-xs text-enterprise-subtle">{t('landing.pricing.quickQuote.result')}</p>
          <p
            key={`${modelSizeB}-${contextTokens}-${peakConcurrency}-${tier}`}
            className={`motion-fade font-mono font-semibold tabular-nums ${cents === undefined ? 'text-base text-enterprise-text' : 'text-3xl text-enterprise-indigo'}`}
          >
            {cents === undefined ? t('landing.pricing.quickQuote.unavailable') : formatCnyWhole(cents / 100, { locale })}
          </p>
        </div>
        <div className="mt-4 space-y-2">
          {cents === undefined || cta.closed ? (
            <button
              type="button"
              onClick={() => onOpenContact({ modelSizeB, contextTokens, peakConcurrency, tier })}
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

const DELIVERY_ROW_KEYS = ['r1', 'r2', 'r3', 'r4'] as const

function DeliveryMatrix({ onOpenContact }: { onOpenContact: () => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  return (
    <div id="delivery-matrix" className="mt-8 grid gap-px border border-enterprise-border bg-enterprise-border lg:grid-cols-2">
      <div className="flex min-w-0 flex-col justify-between bg-enterprise-surface p-5 sm:p-6">
        <div>
          <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('landing.pricing.delivery.cloud.badge')}</p>
          <h3 className="mt-1.5 font-serif text-xl font-semibold leading-tight tracking-tight text-enterprise-text sm:text-2xl">
            {t('landing.pricing.delivery.cloud.title')}
          </h3>
          <p className="mt-1.5 text-sm leading-6 text-enterprise-muted">{t('landing.pricing.delivery.cloud.subtitle')}</p>
          <dl className="mt-4 space-y-2 border-t border-enterprise-border pt-4">
            {DELIVERY_ROW_KEYS.map((rowKey) => (
              <div key={rowKey} className="grid grid-cols-[76px_minmax(0,1fr)] gap-3 text-sm leading-6">
                <dt className="font-mono text-xs leading-6 text-enterprise-subtle">{t(`landing.pricing.delivery.cloud.${rowKey}Key`)}</dt>
                <dd className="text-enterprise-text">{t(`landing.pricing.delivery.cloud.${rowKey}Val`)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-enterprise-border pt-4">
          <span className="font-sans text-xs text-enterprise-subtle">{t('landing.pricing.delivery.cloud.footNote')}</span>
          {!cta.closed ? (
            <PublicLink to={cta.to} onClick={cta.onClick} className={`${secondaryBtn} group`}>
              {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </PublicLink>
          ) : (
            <button type="button" onClick={onOpenContact} className={`${secondaryBtn} group`}>
              {t('landing.contactCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-col justify-between border-t-2 border-t-enterprise-indigo bg-enterprise-raised p-5 sm:p-6">
        <div>
          <p className="font-mono text-xs font-medium tracking-wide text-enterprise-indigo">{t('landing.pricing.delivery.private.badge')}</p>
          <h3 className="mt-1.5 font-serif text-xl font-semibold leading-tight tracking-tight text-enterprise-text sm:text-2xl">
            {t('landing.pricing.delivery.private.title')}
          </h3>
          <p className="mt-1.5 text-sm leading-6 text-enterprise-muted">{t('landing.pricing.delivery.private.subtitle')}</p>
          <dl className="mt-4 space-y-2 border-t border-enterprise-border pt-4">
            {DELIVERY_ROW_KEYS.map((rowKey) => (
              <div key={rowKey} className="grid grid-cols-[76px_minmax(0,1fr)] gap-3 text-sm leading-6">
                <dt className="font-mono text-xs leading-6 text-enterprise-subtle">{t(`landing.pricing.delivery.private.${rowKey}Key`)}</dt>
                <dd className="text-enterprise-text">{t(`landing.pricing.delivery.private.${rowKey}Val`)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-enterprise-border pt-4">
          <span className="font-sans text-xs text-enterprise-subtle">{t('landing.pricing.delivery.private.footNote')}</span>
          <button type="button" onClick={onOpenContact} className={`${primaryBtn} group`}>
            {t('landing.pricing.delivery.private.cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export function PricingSection({ onOpenContact }: { onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t } = useTranslation()
  const [tier, setTier] = useState<PublicTier>(DEFAULT_TIER)
  const [modelSizeB, setModelSizeB] = useState<number>(
    () => publicTableStartingRow()?.workload.modelSizeB ?? PUBLIC_SIZE_LADDER[0]!,
  )
  return (
    <section id="pricing" aria-labelledby="pricing-title" className={sectionShellPapered}>
      <div className="landing-paper" aria-hidden="true" />
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.pricing.eyebrow'))}
          index={sectionIndex('pricing')}
          title={String(t('landing.pricing.title'))}
          subtitle={String(t('landing.pricing.subtitle'))}
          titleId="pricing-title"
        />

        <div className="mt-8 border border-enterprise-border bg-enterprise-surface">
          <div className="grid divide-y divide-enterprise-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="min-w-0 lg:col-span-5">
              <QuickQuote
                tier={tier}
                onTierChange={setTier}
                modelSizeB={modelSizeB}
                onModelSizeChange={setModelSizeB}
                onOpenContact={onOpenContact}
              />
            </div>

            <div className="flex min-w-0 flex-col p-5 sm:p-6 lg:col-span-7">
              <TierPriceList tier={tier} onTierChange={setTier} highlightedSizeB={modelSizeB} />
              <p className="mt-4 border-t border-enterprise-border pt-3 font-sans text-xs leading-5 text-enterprise-subtle sm:text-sm">
                {t('landing.pricing.tableNote')}
              </p>
            </div>
          </div>

          <div className="grid divide-y divide-enterprise-border border-t border-enterprise-border md:grid-cols-2 md:divide-x md:divide-y-0">
            <PerUseCard cardKey="training" />
            <PerUseCard cardKey="eval" />
          </div>
        </div>

        <DeliveryMatrix onOpenContact={() => onOpenContact()} />

        <div className="mt-5 flex flex-col gap-1.5 text-xs leading-5 text-enterprise-subtle sm:flex-row sm:items-center sm:justify-between">
          <p className="font-sans text-enterprise-muted">{t('landing.pricing.perUse.terms')}</p>
          <p className="font-sans">{t('landing.pricing.invoice')}</p>
        </div>
      </div>
    </section>
  )
}
