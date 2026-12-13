import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Users } from 'lucide-react'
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
  cardCls,
  eyebrowLabel,
  onCalcEntryClick,
  primaryBtn,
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

function TierPriceList({ tier, onTierChange }: { tier: PublicTier; onTierChange: (tier: PublicTier) => void }) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const intervals = publicSizeIntervals()
  const starting = publicTableStartingRow()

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

      <div className="mt-4 space-y-1 border-b border-enterprise-border pb-3 font-sans text-sm leading-6 text-enterprise-subtle">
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

      <div role="tabpanel" id="pricing-price-list" aria-labelledby={`pricing-tier-${tier}`} className="mt-4">
        <ul>
          {intervals.map((interval, index) => {
            const price = cellPrice(interval.prices, tier)
            return (
              <li
                key={interval.maxSizeB}
                className={`flex items-baseline gap-4 py-3 ${index === 0 ? '' : 'border-t border-enterprise-border'}`}
              >
                <span className="font-mono text-sm text-enterprise-muted">{`≤${interval.maxSizeB}B`}</span>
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
                      className="motion-fade font-mono text-lg font-medium tabular-nums text-enterprise-text sm:text-xl"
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
  const spec = t(`landing.pricing.perUse.${cardKey}.spec`, { returnObjects: true }) as unknown as Array<{ k: string; v: string }>
  const p = (suffix: string) => t(`landing.pricing.perUse.${cardKey}.${suffix}`)
  return (
    <div className={cardCls + ' flex flex-col p-6'}>
      <p className={eyebrowLabel}>{p('eyebrow')}</p>
      <div className="mt-6 flex flex-wrap items-baseline gap-3">
        <span className="text-4xl font-semibold tracking-tight text-enterprise-text">{p('unit')}</span>
        <span className="text-sm text-enterprise-muted">{p('unitNote')}</span>
      </div>
      <p className="mt-3 text-base leading-7 text-enterprise-muted">{p('desc')}</p>
      <div className="mt-5 border-t border-enterprise-border pt-4">
        <p className={eyebrowLabel}>{p('specTitle')}</p>
        <dl className="mt-2.5 space-y-1.5 font-sans text-sm leading-6">
          {spec.map((row) => (
            <div key={row.k} className="flex gap-3">
              <dt className="w-14 shrink-0 text-enterprise-subtle">{row.k}</dt>
              <dd className="min-w-0 flex-1 text-enterprise-muted">{row.v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-auto pt-6 font-sans text-sm leading-6 text-enterprise-subtle">{p('note')}</p>
    </div>
  )
}

function QuickQuote({
  tier,
  onTierChange,
  onOpenContact,
}: {
  tier: PublicTier
  onTierChange: (tier: PublicTier) => void
  onOpenContact: (inquiry?: ContactInquiry) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const cta = usePrimaryCta()
  const starting = publicTableStartingRow()?.workload
  const [modelSizeB, setModelSizeB] = useState<number>(starting?.modelSizeB ?? PUBLIC_SIZE_LADDER[0]!)
  const [contextTokens, setContextTokens] = useState<number>(starting?.contextTokens ?? PUBLIC_CONTEXT_LADDER[0]!)
  const [peakConcurrency, setPeakConcurrency] = useState<number>(starting?.peakConcurrency ?? PUBLIC_CONCURRENCY_LADDER[0]!)
  const cents = publicPriceCents({ modelSizeB, contextTokens, peakConcurrency }, tier)

  return (
    <div className={cardCls + ' p-5 sm:p-6'}>
      <p className={eyebrowLabel}>{t('landing.pricing.quickQuote.title')}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="quick-model-size">{t('landing.pricing.quickQuote.modelSize')}</Label>
          <Select id="quick-model-size" value={modelSizeB} onChange={(event) => setModelSizeB(Number(event.target.value))} className="mt-1.5 rounded-none">
            {PUBLIC_SIZE_LADDER.map((size) => <option key={size} value={size}>{`${size}B`}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="quick-context">{t('landing.pricing.quickQuote.context')}</Label>
          <Select id="quick-context" value={contextTokens} onChange={(event) => setContextTokens(Number(event.target.value))} className="mt-1.5 rounded-none">
            {PUBLIC_CONTEXT_LADDER.map((context) => <option key={context} value={context}>{`${context / 1024}K`}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="quick-concurrency">{t('landing.pricing.quickQuote.concurrency')}</Label>
          <Select id="quick-concurrency" value={peakConcurrency} onChange={(event) => setPeakConcurrency(Number(event.target.value))} className="mt-1.5 rounded-none">
            {PUBLIC_CONCURRENCY_LADDER.map((concurrency) => <option key={concurrency} value={concurrency}>{concurrency}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="quick-term">{t('landing.pricing.quickQuote.term')}</Label>
          <Select id="quick-term" value={tier} onChange={(event) => onTierChange(event.target.value as PublicTier)} className="mt-1.5 rounded-none">
            {PUBLIC_TIER_ORDER.map((option) => <option key={option} value={option}>{t(`landing.pricing.tier.${option}`)}</option>)}
          </Select>
        </div>
      </div>
      <div className="mt-4 border-t border-enterprise-border pt-4" aria-live="polite">
        <p className="font-sans text-sm text-enterprise-muted">{t('landing.pricing.quickQuote.result')}</p>
        <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-enterprise-text">
          {cents === undefined ? t('landing.pricing.quickQuote.unavailable') : formatCnyWhole(cents / 100, { locale })}
        </p>
      </div>
      <div className="mt-4">
        {cents === undefined || cta.closed ? (
          <button
            type="button"
            onClick={() => onOpenContact({ modelSizeB, contextTokens, peakConcurrency, tier })}
            className={primaryBtn}
          >
            {t('landing.pricing.quickQuote.contactCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
          </button>
        ) : (
          <PublicLink to={cta.to} onClick={cta.onClick} className={primaryBtn}>
            {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1">→</span>
          </PublicLink>
        )}
      </div>
      <p className="mt-3 font-sans text-sm leading-6 text-enterprise-subtle">{t('landing.pricing.quickQuote.note')}</p>
    </div>
  )
}

export function PricingSection({ onOpenContact }: { onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const [tier, setTier] = useState<PublicTier>(DEFAULT_TIER)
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
      </div>
      <div className="mx-auto mt-12 max-w-4xl px-4 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="lg:col-start-1 lg:row-start-1">
            <QuickQuote tier={tier} onTierChange={setTier} onOpenContact={onOpenContact} />
          </div>

          <div className={cardCls + ' p-5 sm:p-6 lg:col-start-1 lg:row-start-2'}>
            <TierPriceList tier={tier} onTierChange={setTier} />
            <div className="mt-6 space-y-2 border-t border-enterprise-border pt-5">
              <p className="font-sans text-sm leading-6 text-enterprise-subtle">{t('landing.pricing.tableNote')}</p>
              <p className="font-sans text-sm leading-6 text-enterprise-subtle">{t('landing.pricing.tierNote')}</p>
            </div>
          </div>

          <div className="grid content-start gap-6 lg:col-start-2 lg:row-span-3 lg:row-start-1">
            <PerUseCard cardKey="training" />
            <PerUseCard cardKey="eval" />
          </div>

          <div className="lg:col-start-1 lg:row-start-3">
            <div className="mt-2 space-y-2">
              <p className="font-sans text-sm leading-6 text-enterprise-subtle">{t('landing.pricing.certaintyNote')}</p>
              <p className="font-sans text-sm leading-6 text-enterprise-subtle">{t('landing.pricing.perUse.terms')}</p>
              <p className="font-sans text-sm leading-6 text-enterprise-subtle">{t('landing.pricing.invoice')}</p>
              <p className="font-sans text-sm leading-6 text-enterprise-subtle">{t('landing.pricing.overseasNote')}</p>
            </div>

            <div className="mt-6">
              {!cta.closed ? (
                <PublicLink to={cta.to} onClick={cta.onClick} className={`${primaryBtn} group`}>
                  {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </PublicLink>
              ) : (
                <button type="button" onClick={() => onOpenContact()} className={`${primaryBtn} group`}>
                  {t('landing.contactCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {!cta.closed ? (
          <>
            <div className="mt-6 flex flex-col items-start gap-4 rounded-control border border-enterprise-border bg-enterprise-surface p-5 sm:flex-row sm:items-center sm:p-6">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className={eyebrowLabel}>{t('landing.pricing.referral.title')}</p>
                <p className="mt-1 text-sm font-medium text-enterprise-text sm:text-base">{t('landing.pricing.referral.desc')}</p>
                <p className="mt-1.5 font-sans text-sm leading-6 text-enterprise-subtle">{t('landing.pricing.referral.terms')}</p>
              </div>
            </div>
            <p className="mx-auto mt-4 max-w-[64ch] text-center font-sans text-sm leading-6 text-enterprise-subtle">
              {t('landing.pricing.giftNote')}
            </p>
          </>
        ) : null}
      </div>
    </section>
  )
}
