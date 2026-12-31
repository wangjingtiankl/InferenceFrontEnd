import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Play } from 'lucide-react'
import { motion, useScroll, useTransform } from 'motion/react'
import { prefersReducedMotion } from '@/lib/motion'
import { EASE_EDITORIAL } from '../fx/primitives'
import type { ContactInquiry } from '../content'
import { MobileHorizonCanvas } from './MobileHorizonCanvas'
import '../../../styles/landing-marquee.css'

const FAMILY_LOGOS: ReadonlyArray<string> = [
  '/media/logos/qwen-color.svg',
  '/media/logos/deepseek-color.svg',
  '/media/logos/zhipu-color.svg',
  '/media/logos/kimi-color.svg',
  '/media/logos/hunyuan-color.svg',
  '/media/logos/minimax-color.svg',
  '/media/logos/meta-color.svg',
  '/media/logos/mistral-color.svg',
  '/media/logos/gemma-color.svg',
  '/media/logos/phi-color.svg',
  '/media/logos/internlm-color.svg',
  '/media/logos/yi-color.svg',
  '/media/logos/baichuan-color.svg',
]

function splitTrailingPunctuation(text: string): { body: string; mark: string } {
  const match = text.match(/^(.*?)([。.])$/)
  if (!match) return { body: text, mark: '' }
  return { body: match[1] ?? text, mark: match[2] ?? '' }
}

function nowrapMobilePhrases(text: string, phrases: string[]) {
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

function MarqueeStrip({ models, hidden }: { models: ReadonlyArray<string>; hidden?: boolean }) {
  return (
    <div className="landing-marquee-group landing-marquee-group--inset" aria-hidden={hidden || undefined}>
      {models.map((model, idx) => {
        const logoSrc = FAMILY_LOGOS[idx]
        return (
          <span key={`${model}-${idx}`} className="landing-marquee-brand text-xs">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt=""
                aria-hidden="true"
                width={15}
                height={15}
                loading="eager"
                decoding="async"
                className="landing-marquee-logo h-[15px] w-[15px]"
              />
            ) : null}
            <span>{model}</span>
          </span>
        )
      })}
    </div>
  )
}

export function MobileHero({
  onWatchDemo,
  onOpenContact,
  onAnchorNavigate,
}: {
  onWatchDemo: () => void
  onOpenContact: (inquiry?: ContactInquiry) => void
  onAnchorNavigate: (href: string) => void
}) {
  const { t, i18n } = useTranslation()
  const sectionRef = useRef<HTMLElement | null>(null)
  const reduced = prefersReducedMotion()
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  })
  const titleY = useTransform(scrollYProgress, [0, 1], [0, -32])
  const titleOpacity = useTransform(scrollYProgress, [0, 0.92], [1, 0.35])
  const horizonY = useTransform(scrollYProgress, [0, 1], [0, 22])

  const title1 = String(t('landing.hero.title1'))
  const title2 = splitTrailingPunctuation(String(t('landing.hero.title2')))
  const aiIdx = title2.body.indexOf('AI ')
  const title2Before = aiIdx >= 0 ? title2.body.slice(0, aiIdx) : title2.body
  const aiPhrase = aiIdx >= 0 ? title2.body.slice(aiIdx) : null
  const rawModels = t('landing.hero.supportedModels', { returnObjects: true })
  const models = Array.isArray(rawModels) ? (rawModels as string[]) : []

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="ldg-m-hero-bg relative isolate flex min-h-[calc(100svh-3.5rem)] flex-col justify-between border-b border-enterprise-border"
    >
      <motion.div
        style={reduced ? undefined : { y: horizonY }}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
      >
        <MobileHorizonCanvas variant="hero" />
      </motion.div>

      <span aria-hidden="true" className="ldg-m-hero-crosshair left-4 top-4 sm:left-6 sm:top-6" />
      <span aria-hidden="true" className="ldg-m-hero-crosshair right-4 top-4 sm:right-6 sm:top-6" />

      <motion.div
        style={reduced ? undefined : { y: titleY, opacity: titleOpacity }}
        className="ldg-m-hero-core relative z-10 mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center px-4 pb-8 pt-6 text-center sm:px-6 md:max-w-[680px]"
      >
        <motion.p
          initial={reduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, ease: EASE_EDITORIAL }}
          className="inline-flex max-w-full items-center justify-center gap-2 border border-enterprise-border/80 bg-enterprise-surface/65 px-2.5 py-1 font-sans text-[11px] font-medium tracking-wide text-enterprise-muted backdrop-blur-sm sm:px-3 sm:text-xs"
        >
          <span aria-hidden="true" className="landing-hero-eyebrow-sq" />
          <span>{t('landing.hero.eyebrow')}</span>
        </motion.p>

        <h1 className="ldg-m-title mt-6 font-serif font-bold leading-[1.12] tracking-[-0.02em] text-enterprise-text [overflow-wrap:anywhere]">
          <span className="block overflow-hidden pb-[0.06em]">
            <motion.span
              className="ldg-m-title-sheen inline-block"
              initial={reduced ? false : { y: '105%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              transition={{ duration: 0.72, ease: EASE_EDITORIAL }}
            >
              {title1}
            </motion.span>
          </span>
          <span className="block overflow-hidden pb-[0.06em]">
            <motion.span
              className="inline-block"
              initial={reduced ? false : { y: '105%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              transition={{ duration: 0.76, delay: 0.08, ease: EASE_EDITORIAL }}
            >
              <span className="ldg-m-title-sheen">{title2Before}</span>
              {aiPhrase ? <span className="ldg-m-title-sheen whitespace-nowrap">{aiPhrase}</span> : null}
              {title2.mark ? (
                <>
                  <motion.span
                    aria-hidden="true"
                    className="landing-hero-cube"
                    initial={reduced ? false : { scale: 0, rotate: -45 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ duration: 0.45, delay: 0.44, ease: EASE_EDITORIAL }}
                  />
                  <span className="sr-only">{title2.mark}</span>
                </>
              ) : null}
            </motion.span>
          </span>
        </h1>

        <motion.p
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.56, delay: 0.22, ease: EASE_EDITORIAL }}
          className="ldg-m-hero-sub mt-6 max-w-[44ch] font-sans text-[15px] leading-7 text-enterprise-muted [text-wrap:pretty] md:text-base"
        >
          <span className="text-enterprise-text/90">{nowrapMobilePhrases(String(t('landing.hero.subtitle')), i18n.language?.startsWith('en') ? ['dedicated small model', 'same questions'] : ['训练专属小模型', '同一组题'])}</span>
        </motion.p>

        <motion.div
          initial={reduced ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.56, delay: 0.34, ease: EASE_EDITORIAL }}
          className="ldg-m-hero-cta mt-9 flex w-full max-w-[340px] flex-col items-center gap-2.5"
        >
          <button
            type="button"
            onClick={() => onOpenContact({ track: 'cloudDedicated' })}
            className="ldg-cta-optical inline-flex h-12 w-full items-center justify-center rounded-none bg-enterprise-inverse px-6 text-sm font-semibold tracking-wide text-enterprise-on-inverse transition-all duration-fast hover:opacity-90 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            <span>{t('landing.hero.applyCta')}</span>
            <span aria-hidden="true" className="ml-2">→</span>
          </button>

          <button
            type="button"
            onClick={onWatchDemo}
            className="inline-flex h-11 w-full items-center justify-between gap-2.5 rounded-none border border-enterprise-border-strong bg-enterprise-surface/65 px-4 font-sans text-sm font-medium text-enterprise-text backdrop-blur-sm transition-all duration-fast hover:border-enterprise-indigo/70 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            <span className="inline-flex items-center gap-2.5">
              <span className="ldg-m-play-ring inline-flex h-6 w-6 items-center justify-center rounded-full border border-enterprise-indigo/75 bg-enterprise-bg/90">
                <Play className="ml-0.5 h-2.5 w-2.5 fill-current text-enterprise-indigo" aria-hidden="true" />
              </span>
              <span>{t('landing.hero.watchDemo')}</span>
            </span>
            <span aria-hidden="true" className="font-mono text-[11px] tabular-nums text-enterprise-subtle">
              00:35
            </span>
          </button>
        </motion.div>

      </motion.div>

      <div className="relative z-10 flex flex-col items-center pb-1">
        <a
          href="#mechanism"
          onClick={() => onAnchorNavigate('#mechanism')}
          className="ldg-m-hero-scroll mb-3.5 inline-flex flex-col items-center gap-1.5 font-mono text-[11px] tracking-widest text-enterprise-subtle transition-colors duration-fast hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          <span>{t('landing.mobile.scrollCue')}</span>
          <span aria-hidden="true" className="ldg-m-scroll-cue" />
        </a>

        {models.length > 0 ? (
          <div
            aria-label={String(t('landing.hero.supportedModelsLabel'))}
            className="ldg-m-marquee-bar w-full border-t border-enterprise-border/70 opacity-70 backdrop-blur-[2px]"
          >
            <div className="ldg-m-marquee ldg-m-marquee--inset">
              <div className="landing-marquee-track">
                <MarqueeStrip models={models} />
                <MarqueeStrip models={models} hidden />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}
