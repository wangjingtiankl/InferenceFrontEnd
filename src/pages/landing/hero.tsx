import { useTranslation } from 'react-i18next'
import { Play } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { HEAD_FONT } from './content'
import { ClosedLoopFigure } from '@/components/ClosedLoopFigure'
import { ModelFamilyGrid } from './ModelFamilyGrid'
import { primaryBtn, secondaryBtn, usePrimaryCta, blueprintLabel } from './shared'

export function HeroSection({ onWatchDemo, onOpenContact }: { onWatchDemo?: () => void; onOpenContact: () => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()

  return (
    <section
      id="hero"
      className="relative isolate grid items-start gap-6 border-b border-enterprise-border px-4 pt-8 sm:gap-8 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_50%] lg:items-center lg:gap-10 lg:pt-20"
    >
      <div className="landing-paper landing-hero-grid landing-grid-reveal" aria-hidden="true" />
      <div className="landing-hero-aura" aria-hidden="true" />
      <div className="landing-hero-stagger min-w-0 max-w-[640px] pb-1 lg:pb-6">
        <div className="min-w-0">
          <p className="mb-4 inline-flex max-w-full flex-wrap items-center gap-2 border border-enterprise-border bg-enterprise-surface px-3 py-1.5 text-xs text-enterprise-text sm:mb-5">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo" aria-hidden="true" />
            <span className="font-mono font-semibold tracking-wide text-enterprise-indigo">{t('landing.hero.eyebrowTag')}</span>
            <span aria-hidden="true" className="text-enterprise-dim">·</span>
            <span className="font-sans text-enterprise-text">{t('landing.hero.eyebrow')}</span>
          </p>
          <h1
            className="landing-hero-title font-serif font-bold leading-[1.08] tracking-[-0.03em] text-enterprise-text [overflow-wrap:anywhere]"
          >
            <span className="landing-hero-title-lead">{t('landing.hero.title1')}</span>
            <br />
            <span className="text-enterprise-indigo">{t('landing.hero.title2')}</span>
          </h1>
        </div>
        <p className="mt-4 max-w-[54ch] text-base leading-7 text-enterprise-muted sm:mt-5 sm:text-lg sm:leading-8" style={{ fontFamily: HEAD_FONT }}>
          {t('landing.hero.subtitle')}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-8">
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
        <p className="mt-5 font-mono text-xs leading-6 text-enterprise-subtle sm:mt-6 sm:text-sm">
          {t('landing.hero.enterpriseLine')}
        </p>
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
        <ModelFamilyGrid />
      </div>
    </section>
  )
}
