import { useRef } from 'react'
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
  const heroRef = useRef<HTMLElement | null>(null)
  const crossRef = useRef<HTMLDivElement | null>(null)
  const coordRef = useRef<HTMLSpanElement | null>(null)
  const onHeroMouseMove = (e: React.MouseEvent) => {
    const host = heroRef.current
    const cross = crossRef.current
    if (!host || !cross) return
    const r = host.getBoundingClientRect()
    const x = Math.round(e.clientX - r.left)
    const y = Math.round(e.clientY - r.top)
    cross.style.opacity = '1'
    cross.style.setProperty('--cx', `${x}px`)
    cross.style.setProperty('--cy', `${y}px`)
    if (coordRef.current) {
      coordRef.current.textContent = `X ${String(x).padStart(4, '0')} · Y ${String(y).padStart(4, '0')}`
    }
  }
  const onHeroMouseLeave = () => {
    if (crossRef.current) crossRef.current.style.opacity = '0'
  }

  return (
    <section
      id="hero"
      ref={heroRef}
      onMouseMove={onHeroMouseMove}
      onMouseLeave={onHeroMouseLeave}
      className="relative isolate grid items-start gap-8 border-b border-enterprise-border px-4 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[minmax(0,1fr)_52%] lg:items-center lg:gap-6 lg:pt-28"
    >
      <div className="landing-paper landing-hero-grid landing-grid-reveal" aria-hidden="true" />
      <div className="landing-hero-stagger min-w-0 max-w-[720px]">
        <h1
          className="landing-hero-title font-serif font-bold leading-[1.06] tracking-[-0.03em] text-enterprise-text [overflow-wrap:anywhere]"
        >
          <span className="landing-hero-title-lead">{t('landing.hero.title1')}</span>
          <br />
          <span className="bg-gradient-to-r from-[rgb(var(--enterprise-hero-grad-a))] via-[rgb(var(--enterprise-hero-grad-b))] to-[rgb(var(--enterprise-hero-grad-c))] bg-clip-text text-transparent">{t('landing.hero.title2')}</span>
        </h1>
        <p className="mt-4 max-w-[60ch] text-base leading-7 text-enterprise-muted" style={{ fontFamily: HEAD_FONT }}>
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
          <p className="mt-4 font-mono text-sm text-enterprise-muted">
            {t('landing.hero.priceFrom', { size: starting.maxSizeB, day: yuan(day / 100), month: yuan(month / 100) })}
          </p>
        ) : null}
      </div>

      <ClosedLoopFigure />

      <div className="landing-hero-reveal-ruler -mx-4 grid grid-cols-1 gap-px border-t border-enterprise-border bg-enterprise-border font-sans text-sm sm:-mx-6 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex min-w-0 items-center gap-2 bg-enterprise-bg px-4 py-2.5">
          <span aria-hidden="true" className={blueprintLabel}>API</span>
          <span className="truncate text-enterprise-text">OpenAI · Anthropic</span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5 bg-enterprise-bg px-4 py-2.5">
          <span aria-hidden="true" className={blueprintLabel}>NOTES</span>
          {(t('landing.hero.authBadges', { returnObjects: true }) as unknown as string[]).map((label, i) => (
            <span key={label} className="inline-flex items-center gap-1.5 text-enterprise-muted">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${i === 0 ? 'bg-enterprise-indigo' : 'bg-enterprise-muted'}`} aria-hidden="true" />
              {label}
            </span>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-enterprise-border px-4 py-3 font-sans text-sm text-enterprise-muted sm:px-6 lg:col-span-2">
        <span className="text-eyebrow uppercase text-enterprise-subtle">{t('landing.hero.supportedModelsLabel')}</span>
        {(t('landing.hero.supportedModels', { returnObjects: true }) as unknown as string[]).map((model) => (
          <span key={model} className="rounded-pill border border-enterprise-border px-2.5 py-1 text-enterprise-text">{model}</span>
        ))}
      </div>
      <div ref={crossRef} className="landing-crosshair hidden lg:block" aria-hidden="true">
        <span ref={coordRef} className="landing-crosshair-tag" />
      </div>
    </section>
  )
}
