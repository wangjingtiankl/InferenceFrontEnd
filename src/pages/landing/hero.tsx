import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Play } from 'lucide-react'
import { motion, useScroll, useTransform } from 'motion/react'
import { PublicLink } from '@/components/PublicLink'
import { prefersReducedMotion } from '@/lib/motion'
import type { ContactInquiry } from './content'
import { HeroLightField } from './fx/HeroLightField'
import { EASE_EDITORIAL, MagneticWrap } from './fx/primitives'
import { ModelFamilyGrid } from './ModelFamilyGrid'
import { heroPrimaryBtn, sectionInner, usePrimaryCta } from './shared'

function splitTrailingPunctuation(text: string): { body: string; mark: string } {
  const match = text.match(/^(.*?)([。.])$/)
  if (!match) return { body: text, mark: '' }
  return { body: match[1] ?? text, mark: match[2] ?? '' }
}

export function HeroSection({ onWatchDemo, onOpenContact }: { onWatchDemo?: () => void; onOpenContact: (inquiry?: ContactInquiry) => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const sectionRef = useRef<HTMLElement | null>(null)
  const reduced = prefersReducedMotion()
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  })
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -34])
  const contentOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.35])
  const arcY = useTransform(scrollYProgress, [0, 1], [0, 42])

  const title1 = String(t('landing.hero.title1'))
  const title2Raw = String(t('landing.hero.title2'))
  const title2 = splitTrailingPunctuation(title2Raw)

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="landing-cinema relative isolate flex min-h-[min(calc(100svh-64px),860px)] flex-col justify-center overflow-hidden border-b border-enterprise-border"
    >
      <HeroLightField variant="hero" />
      <div className="landing-cinema-rails" aria-hidden="true" />
      <div className="landing-cinema-grain" aria-hidden="true" />

      <motion.svg
        style={reduced ? undefined : { y: arcY }}
        className="landing-cinema-arc"
        viewBox="0 0 1480 250"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="heroArcFade" x1="0" y1="0" x2="1" y2="0">
            <stop className="landing-arc-stop-0" offset="0%" />
            <stop className="landing-arc-stop-1" offset="22%" />
            <stop className="landing-arc-stop-2" offset="50%" />
            <stop className="landing-arc-stop-1" offset="78%" />
            <stop className="landing-arc-stop-0" offset="100%" />
          </linearGradient>
          <linearGradient id="heroArcPulse" x1="0" y1="0" x2="1" y2="0">
            <stop className="landing-arc-p0" offset="0%" />
            <stop className="landing-arc-p1" offset="50%" />
            <stop className="landing-arc-p2" offset="100%" />
          </linearGradient>
        </defs>
        <path d="M 40 242 Q 740 82 1440 242" stroke="url(#heroArcFade)" strokeWidth="1" />
        <path className="landing-cinema-arc-pulse" d="M 40 242 Q 740 82 1440 242" stroke="url(#heroArcPulse)" strokeWidth="1.6" strokeLinecap="round" />
        <path className="landing-cinema-arc-sub" d="M 140 250 Q 740 124 1340 250" strokeWidth="1" strokeDasharray="2 8" />
      </motion.svg>

      <motion.div
        style={reduced ? undefined : { y: contentY, opacity: contentOpacity }}
        className={`${sectionInner} relative z-10 flex flex-1 flex-col items-center justify-center py-16 text-center sm:py-20 lg:py-24`}
      >
        <div className="landing-hero-stagger flex w-full flex-col items-center">
          <p className="mb-7 inline-flex max-w-full items-center justify-center gap-3.5 text-xs tracking-wider text-enterprise-muted sm:text-sm">
            <motion.span
              aria-hidden="true"
              initial={reduced ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, delay: 0.12, ease: EASE_EDITORIAL }}
              style={{ transformOrigin: 'right' }}
              className="landing-hero-hairline hidden sm:inline-block"
            />
            <span className="inline-flex items-center gap-2.5 font-medium text-enterprise-text/90">
              <span aria-hidden="true" className="landing-hero-eyebrow-sq" />
              <span>{t('landing.hero.eyebrow')}</span>
            </span>
            <motion.span
              aria-hidden="true"
              initial={reduced ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, delay: 0.12, ease: EASE_EDITORIAL }}
              style={{ transformOrigin: 'left' }}
              className="landing-hero-hairline landing-hero-hairline--right hidden sm:inline-block"
            />
          </p>

          <h1 className="landing-cinema-title font-serif font-bold leading-[1.06] tracking-[-0.04em] text-enterprise-text [overflow-wrap:anywhere]">
            <span className="inline-block overflow-hidden pb-[0.06em] align-top">
              <motion.span
                className="inline-block"
                initial={{ y: '105%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                transition={{ duration: 0.72, ease: EASE_EDITORIAL }}
              >
                {title1}
              </motion.span>
            </span>
            <br />
            <span className="inline-block overflow-hidden pb-[0.06em] align-top">
              <motion.span
                className="inline-block"
                initial={{ y: '105%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                transition={{ duration: 0.76, delay: 0.1, ease: EASE_EDITORIAL }}
              >
                <span>{title2.body}</span>
                {title2.mark ? (
                  <>
                    <motion.span
                      aria-hidden="true"
                      className="landing-hero-cube"
                      initial={{ scale: 0, rotate: -45 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ duration: 0.45, delay: 0.46, ease: EASE_EDITORIAL }}
                    />
                    <span className="sr-only">{title2.mark}</span>
                  </>
                ) : null}
              </motion.span>
            </span>
          </h1>

          <p className="mt-6 max-w-[48ch] font-sans text-base leading-7 text-enterprise-muted sm:mt-7 sm:text-lg sm:leading-8">
            <span className="text-enterprise-text/90">{t('landing.hero.subtitle')}</span>
            <br className="hidden sm:inline" />{' '}
            <span>{t('landing.hero.subtitleNote')}</span>
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5 sm:mt-9">
            {!cta.closed ? (
              <>
                <MagneticWrap>
                  <PublicLink to={cta.to} onClick={cta.onClick} className={heroPrimaryBtn}>
                    {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
                  </PublicLink>
                </MagneticWrap>
                <button
                  type="button"
                  onClick={() => onOpenContact({ track: 'cloudDedicated' })}
                  className="inline-flex h-12 min-h-[44px] items-center justify-center rounded-none border border-enterprise-border-strong bg-enterprise-bg/60 px-6 text-sm font-medium text-enterprise-text backdrop-blur-sm transition-all duration-fast hover:-translate-y-px hover:border-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transform-none sm:min-h-0"
                >
                  {t('landing.hero.enterpriseCta')}
                </button>
              </>
            ) : (
              <MagneticWrap>
                <button type="button" onClick={() => onOpenContact({ track: 'cloudDedicated' })} className={heroPrimaryBtn}>
                  {t('landing.contactCta')} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
                </button>
              </MagneticWrap>
            )}
            {onWatchDemo ? (
              <button
                type="button"
                onClick={onWatchDemo}
                className="group inline-flex h-12 min-h-[44px] items-center justify-center px-3 text-sm font-medium text-enterprise-muted transition-colors duration-fast hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:min-h-0"
              >
                <Play className="mr-2 h-3.5 w-3.5 fill-current text-enterprise-indigo transition-transform duration-fast group-hover:scale-110 motion-reduce:transform-none" aria-hidden="true" />
                {t('landing.hero.watchDemo')}
              </button>
            ) : null}
          </div>

          <ModelFamilyGrid />
        </div>
      </motion.div>
    </section>
  )
}
