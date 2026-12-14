import { useTranslation } from 'react-i18next'
import { Play } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import { publicTableStartingRow } from '@/lib/publicRateCard'
import { HEAD_FONT } from './content'
import { ClosedLoopFigure } from '@/components/ClosedLoopFigure'
import { primaryBtn, secondaryBtn, usePrimaryCta, blueprintLabel } from './shared'

export function HeroSection({ onWatchDemo, onOpenContact }: { onWatchDemo?: () => void; onOpenContact: () => void }) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const cta = usePrimaryCta()
  const starting = publicTableStartingRow()
  const day = starting?.prices.find((price) => price.tier === 'day')?.cents
  const month = starting?.prices.find((price) => price.tier === 'month')?.cents
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })

  return (
    <section
      id="hero"
      className="relative isolate grid items-start gap-8 border-b border-enterprise-border px-4 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_50%] lg:items-center lg:gap-10 lg:pt-20"
    >
      <div className="landing-paper landing-hero-grid landing-grid-reveal" aria-hidden="true" />
      <div className="landing-hero-aura" aria-hidden="true" />
      <div className="landing-hero-stagger min-w-0 max-w-[640px] pb-2 lg:pb-6">
        <h1
          className="landing-hero-title font-serif font-bold leading-[1.08] tracking-[-0.03em] text-enterprise-text [overflow-wrap:anywhere]"
        >
          <span className="landing-hero-title-lead">{t('landing.hero.title1')}</span>
          <br />
          <span className="text-enterprise-indigo">{t('landing.hero.title2')}</span>
        </h1>
        <p className="mt-5 max-w-[54ch] text-base leading-7 text-enterprise-muted sm:text-lg sm:leading-8" style={{ fontFamily: HEAD_FONT }}>
          {t('landing.hero.subtitle')}
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {!cta.closed ? (
            <PublicLink to={cta.to} onClick={cta.onClick} className={primaryBtn}>
              {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </PublicLink>
          ) : (
            <button type="button" onClick={onOpenContact} className={primaryBtn}>
              {t('landing.contactCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </button>
          )}
          {onWatchDemo ? (
            <button type="button" onClick={onWatchDemo} className={secondaryBtn}>
              <Play className="mr-1.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {t('landing.hero.watchDemo')}
            </button>
          ) : null}
        </div>
        {starting && day !== undefined && month !== undefined ? (
          <p className="mt-6 border-l-2 border-enterprise-indigo/70 pl-3 font-mono text-xs leading-5 text-enterprise-muted sm:text-sm">
            {t('landing.hero.priceFrom', { size: starting.maxSizeB, day: yuan(day / 100), month: yuan(month / 100) })}
          </p>
        ) : null}
      </div>

      <ClosedLoopFigure />

      <div className="landing-hero-reveal-ruler -mx-4 mt-2 border-t border-enterprise-border bg-enterprise-border font-sans text-sm sm:-mx-6 lg:col-span-2 lg:mt-4">
        <div className="grid grid-cols-1 gap-px sm:grid-cols-2 lg:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex min-w-0 items-center gap-2.5 bg-enterprise-bg px-4 py-3 sm:px-6">
            <span aria-hidden="true" className={blueprintLabel}>API</span>
            <span className="truncate font-mono text-xs text-enterprise-text sm:text-sm">OpenAI · Anthropic</span>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1.5 bg-enterprise-bg px-4 py-3 sm:px-6">
            <span aria-hidden="true" className={blueprintLabel}>NOTES</span>
            {(t('landing.hero.authBadges', { returnObjects: true }) as unknown as string[]).map((label, i) => (
              <span key={label} className="inline-flex items-center gap-1.5 text-xs text-enterprise-muted sm:text-sm">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${i === 0 ? 'bg-enterprise-indigo' : 'bg-enterprise-dim'}`} aria-hidden="true" />
                {label}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-px flex flex-wrap items-center gap-x-2.5 gap-y-2 bg-enterprise-surface/60 px-4 py-3 text-sm text-enterprise-muted sm:px-6">
          <span className={`${blueprintLabel} mr-1`}>{t('landing.hero.supportedModelsLabel')}</span>
          {(t('landing.hero.supportedModels', { returnObjects: true }) as unknown as string[]).map((model) => (
            <span
              key={model}
              className="border border-enterprise-border bg-enterprise-bg px-2.5 py-0.5 font-mono text-xs text-enterprise-text"
            >
              {model}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
