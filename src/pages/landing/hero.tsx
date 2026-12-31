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
import { HeroCompare } from './HeroCompare'
import { heroPrimaryBtn, secondaryBtn, sectionInner, usePrimaryCta } from './shared'

function splitTrailingPunctuation(text: string): { body: string; mark: string } {
  const match = text.match(/^(.*?)([。.])$/)
  if (!match) return { body: text, mark: '' }
  return { body: match[1] ?? text, mark: match[2] ?? '' }
}

function nowrapPhrases(text: string, phrases: string[]) {
  const parts: Array<string | { phrase: string }> = [text]
  for (const phrase of phrases) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const seg = parts[i]!
      if (typeof seg !== 'string' || !seg.includes(phrase)) continue
      const at = seg.indexOf(phrase)
      parts.splice(i, 1, seg.slice(0, at), { phrase }, seg.slice(at + phrase.length))
    }
  }
  return parts.map((part, i) => (typeof part === 'string' ? part : <span key={i} className="whitespace-nowrap">{part.phrase}</span>))
}

export function HeroSection({ onWatchDemo, onOpenContact }: { onWatchDemo?: () => void; onOpenContact: (inquiry?: ContactInquiry) => void; onAnchorNavigate?: (href: string) => void }) {
  const { t, i18n } = useTranslation()
  const cta = usePrimaryCta()
  const sectionRef = useRef<HTMLElement | null>(null)
  const reduced = prefersReducedMotion()
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  })
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -34])
  const contentOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.35])

  const title1 = String(t('landing.hero.title1'))
  const title2Raw = String(t('landing.hero.title2'))
  const title2 = splitTrailingPunctuation(title2Raw)
  const aiIdx = title2.body.indexOf('AI ')
  const title2Before = aiIdx >= 0 ? title2.body.slice(0, aiIdx) : title2.body
  const aiPhrase = aiIdx >= 0 ? title2.body.slice(aiIdx) : null

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="landing-cinema relative isolate overflow-hidden border-b border-enterprise-border"
    >
      <HeroLightField variant="hero" />
      <div className="landing-cinema-rails" aria-hidden="true" />
      <div className="landing-cinema-grain" aria-hidden="true" />

      <motion.div
        style={reduced ? undefined : { y: contentY, opacity: contentOpacity }}
        className={`${sectionInner} relative z-10 py-16 sm:py-24 lg:py-28`}
      >
        <div className="landing-hero-stagger flex w-full flex-col items-center text-center">
          <p className="mb-7 inline-flex max-w-full items-center justify-center gap-2.5 text-xs tracking-wider text-enterprise-muted sm:mb-9 sm:text-sm">
            <span aria-hidden="true" className="landing-hero-eyebrow-sq" />
            <span className="font-medium text-enterprise-text/90">{t('landing.hero.eyebrow')}</span>
          </p>

          <h1
            style={{ fontSize: 'clamp(2.5rem, 4.6vw, 4.25rem)' }}
            className="landing-cinema-title font-serif font-bold leading-[1.12] tracking-[-0.018em] text-enterprise-text [overflow-wrap:anywhere]"
          >
            <span className="block overflow-hidden pb-[0.06em]">
              <motion.span
                className="inline-block"
                initial={{ y: '105%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                transition={{ duration: 0.72, ease: EASE_EDITORIAL }}
              >
                {title1}
              </motion.span>
            </span>
            <span className="mt-2 block overflow-hidden pb-[0.06em]">
              <motion.span
                className="inline-block"
                initial={{ y: '105%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                transition={{ duration: 0.76, delay: 0.1, ease: EASE_EDITORIAL }}
              >
                <span>{title2Before}</span>
                {aiPhrase ? <span className="whitespace-nowrap">{aiPhrase}</span> : null}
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

          <p className="mx-auto mt-8 max-w-[46ch] font-sans text-base leading-7 text-enterprise-muted [text-wrap:balance] sm:mt-10 sm:text-lg sm:leading-8">
            <span className="text-enterprise-text/90">{nowrapPhrases(String(t('landing.hero.subtitle')), i18n.language?.startsWith('en') ? ['dedicated small model', 'same questions'] : ['训练专属小模型', '同一组题'])}</span>
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5 sm:mt-11">
            {!cta.closed ? (
              <>
                <MagneticWrap>
                  <PublicLink to={cta.to} onClick={cta.onClick} className={heroPrimaryBtn}>
                    {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
                  </PublicLink>
                </MagneticWrap>
                {cta.user ? (
                  <PublicLink to="/deployments?new=1" className={secondaryBtn}>
                    {String(t('landing.nav.deploy'))} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
                  </PublicLink>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenContact({ track: 'cloudDedicated' })}
                    className="inline-flex h-12 min-h-[44px] items-center justify-center rounded-none border border-enterprise-border-strong bg-enterprise-bg/60 px-6 text-sm font-medium text-enterprise-text backdrop-blur-sm transition-all duration-fast hover:-translate-y-px hover:border-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transform-none sm:min-h-0"
                  >
                    {t('landing.hero.enterpriseCta')}
                  </button>
                )}
              </>
            ) : (
              <MagneticWrap>
                <button type="button" onClick={() => onOpenContact({ track: 'cloudDedicated' })} className={heroPrimaryBtn}>
                  {t('landing.hero.applyCta')} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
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
        </div>

        <div className="opacity-80">
          <ModelFamilyGrid />
        </div>
      </motion.div>
    </section>
  )
}

export function HeroCompareSection({ onAnchorNavigate }: { onAnchorNavigate?: (href: string) => void }) {
  const { t } = useTranslation()
  return (
    <section className="relative border-b border-enterprise-border bg-enterprise-bg">
      <div className={`${sectionInner} py-20 sm:py-28`}>
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center text-center">
          <p className="inline-flex items-center gap-2.5 font-sans text-xs font-medium tracking-wider text-enterprise-indigo sm:text-sm">
            <span aria-hidden="true" className="landing-hero-eyebrow-sq" />
            <span>{t('landing.heroCompareScreen.eyebrow')}</span>
          </p>
          <h2 className="mt-5 font-serif text-3xl font-bold leading-tight tracking-[-0.02em] text-enterprise-text sm:text-4xl">
            {t('landing.heroCompareScreen.title')}
          </h2>
          <p className="mt-4 max-w-[52ch] font-sans text-sm leading-6 text-enterprise-muted sm:text-base sm:leading-7">
            {t('landing.heroCompareScreen.lead')}
          </p>
          <div className="mt-10 w-full sm:mt-12">
            <HeroCompare onAnchorNavigate={onAnchorNavigate} />
          </div>
        </div>
      </div>
    </section>
  )
}
