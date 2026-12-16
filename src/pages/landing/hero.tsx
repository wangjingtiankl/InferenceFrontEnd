import { useTranslation } from 'react-i18next'
import { Play } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { HEAD_FONT } from './content'
import { ClosedLoopFigure } from '@/components/ClosedLoopFigure'
import { ModelFamilyGrid } from './ModelFamilyGrid'
import { blueprintLabel, primaryBtn, railInner, secondaryBtn, usePrimaryCta } from './shared'

export function HeroSection({ onWatchDemo, onOpenContact }: { onWatchDemo?: () => void; onOpenContact: () => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const enterpriseItems = String(t('landing.hero.enterpriseLine')).split(' · ').filter(Boolean)

  return (
    <section id="hero" className="relative isolate border-b border-enterprise-border">
      <div className="landing-paper landing-hero-grid landing-grid-reveal" aria-hidden="true" />
      <div className="landing-hero-aura" aria-hidden="true" />

      <div className={`${railInner} grid items-start gap-8 pb-12 pt-10 sm:gap-10 sm:pb-14 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_48%] lg:items-center lg:gap-12 lg:pb-16 lg:pt-16`}>
        <div className="landing-hero-stagger min-w-0 max-w-[560px]">
          <div className="min-w-0">
            <p className="mb-5 inline-flex max-w-full flex-wrap items-center gap-2 text-xs text-enterprise-muted">
              <span className="h-1.5 w-1.5 shrink-0 bg-enterprise-indigo" aria-hidden="true" />
              <span className="font-sans text-enterprise-muted">{t('landing.hero.eyebrow')}</span>
            </p>
            <h1
              className="landing-hero-title font-serif font-bold leading-[1.08] tracking-[-0.03em] text-enterprise-text [overflow-wrap:anywhere]"
            >
              <span className="landing-hero-title-lead">{t('landing.hero.title1')}</span>
              <br />
              <span className="text-enterprise-indigo">{t('landing.hero.title2')}</span>
            </h1>
          </div>
          <p className="mt-5 max-w-[46ch] text-base leading-7 text-enterprise-muted sm:text-lg sm:leading-8" style={{ fontFamily: HEAD_FONT }}>
            {t('landing.hero.subtitle')}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {!cta.closed ? (
              <>
                <PublicLink to={cta.to} onClick={cta.onClick} className={primaryBtn}>
                  {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </PublicLink>
                <button type="button" onClick={onOpenContact} className={secondaryBtn}>
                  {t('landing.hero.enterpriseCta')}
                </button>
              </>
            ) : (
              <button type="button" onClick={onOpenContact} className={primaryBtn}>
                {t('landing.contactCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </button>
            )}
            {onWatchDemo ? (
              <button
                type="button"
                onClick={onWatchDemo}
                className="inline-flex h-11 min-h-[44px] items-center justify-center px-3 text-sm font-medium text-enterprise-muted transition-colors duration-fast hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:min-h-0"
              >
                <Play className="mr-1.5 h-3.5 w-3.5 fill-current text-enterprise-indigo" aria-hidden="true" />
                {t('landing.hero.watchDemo')}
              </button>
            ) : null}
          </div>

          <ul className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-enterprise-border pt-4 font-sans text-xs leading-5 text-enterprise-subtle">
            {enterpriseItems.map((item) => (
              <li key={item} className="inline-flex items-center gap-2 whitespace-nowrap">
                <span aria-hidden="true" className="h-1 w-1 shrink-0 bg-enterprise-indigo/70" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <ClosedLoopFigure />
      </div>

      <div className="landing-hero-reveal-ruler border-t border-enterprise-border bg-enterprise-surface/40 font-sans text-sm">
        <div className={`${railInner} flex flex-col divide-y divide-enterprise-border lg:flex-row lg:items-center lg:justify-between lg:divide-x lg:divide-y-0`}>
          <div className="flex shrink-0 items-center gap-2.5 py-3.5 lg:pr-6">
            <span aria-hidden="true" className={blueprintLabel}>API</span>
            <span className="font-mono text-xs text-enterprise-text sm:text-sm">OpenAI · Anthropic</span>
          </div>
          <ModelFamilyGrid />
        </div>
      </div>
    </section>
  )
}
