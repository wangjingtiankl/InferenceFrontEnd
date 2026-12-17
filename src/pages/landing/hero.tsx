import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Play } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { prefersReducedMotion } from '@/lib/motion'
import { ModelFamilyGrid } from './ModelFamilyGrid'
import { heroPrimaryBtn, railInner, sectionInner, usePrimaryCta } from './shared'

type ProofItem = {
  scene: string
  old: string
  tuned: string
  delta: string
  promise: string
}

function splitTrailingPunctuation(text: string): { body: string; mark: string } {
  const match = text.match(/^(.*?)([。.])$/)
  if (!match) return { body: text, mark: '' }
  return { body: match[1] ?? text, mark: match[2] ?? '' }
}

export function HeroSection({ onWatchDemo, onOpenContact }: { onWatchDemo?: () => void; onOpenContact: () => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const stageRef = useRef<HTMLElement | null>(null)
  const rawProofs = t('landing.hero.proofStrip.items', { returnObjects: true })
  const proofs: ProofItem[] = Array.isArray(rawProofs) ? (rawProofs as ProofItem[]) : []
  const [proofIndex, setProofIndex] = useState(0)
  const [proofPaused, setProofPaused] = useState(false)

  useEffect(() => {
    if (proofs.length <= 1 || proofPaused || prefersReducedMotion()) return
    const timer = window.setInterval(() => {
      setProofIndex((prev) => (prev + 1) % proofs.length)
    }, 4500)
    return () => window.clearInterval(timer)
  }, [proofs.length, proofPaused])

  const activeProof = proofs[proofIndex % Math.max(1, proofs.length)] ?? null
  const title1 = String(t('landing.hero.title1'))
  const title2Raw = String(t('landing.hero.title2'))
  const title2 = splitTrailingPunctuation(title2Raw)

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const el = stageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--hero-mx', `${Math.round(event.clientX - rect.left)}px`)
    el.style.setProperty('--hero-my', `${Math.round(event.clientY - rect.top)}px`)
  }

  return (
    <section
      id="hero"
      ref={stageRef}
      onPointerMove={onPointerMove}
      className="landing-cinema relative isolate flex min-h-[calc(100svh-64px)] flex-col justify-between overflow-hidden border-b border-enterprise-border"
    >
      <div className="landing-cinema-dots" aria-hidden="true" />
      <div className="landing-cinema-glow" aria-hidden="true" />
      <div className="landing-cinema-cursor" aria-hidden="true" />
      <div className="landing-cinema-rails" aria-hidden="true" />
      <div className="landing-cinema-grain" aria-hidden="true" />

      <svg className="landing-cinema-arc" viewBox="0 0 1480 250" fill="none" aria-hidden="true">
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
      </svg>

      <div className={`${sectionInner} relative z-10 flex flex-1 flex-col items-center justify-center py-12 text-center sm:py-14 lg:py-16`}>
        <div className="landing-hero-stagger flex w-full flex-col items-center">
          <p className="mb-7 inline-flex max-w-full items-center justify-center gap-3.5 text-xs tracking-wider text-enterprise-muted sm:text-sm">
            <span aria-hidden="true" className="landing-hero-hairline hidden sm:inline-block" />
            <span className="inline-flex items-center gap-2.5 font-medium text-enterprise-text/90">
              <span aria-hidden="true" className="landing-hero-eyebrow-sq" />
              <span>{t('landing.hero.eyebrow')}</span>
            </span>
            <span aria-hidden="true" className="landing-hero-hairline landing-hero-hairline--right hidden sm:inline-block" />
          </p>

          <h1 className="landing-cinema-title font-serif font-bold leading-[1.04] tracking-[-0.04em] text-enterprise-text [overflow-wrap:anywhere]">
            <span>{title1}</span>
            <br />
            <span>{title2.body}</span>
            {title2.mark ? (
              <>
                <span aria-hidden="true" className="landing-hero-cube" />
                <span className="sr-only">{title2.mark}</span>
              </>
            ) : null}
          </h1>

          <p className="mt-6 max-w-[48ch] font-sans text-base leading-7 text-enterprise-muted sm:mt-7 sm:text-lg sm:leading-8">
            <span className="text-enterprise-text/90">{t('landing.hero.subtitle')}</span>
            <br className="hidden sm:inline" />{' '}
            <span>{t('landing.hero.subtitleNote')}</span>
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5 sm:mt-9">
            {!cta.closed ? (
              <>
                <PublicLink to={cta.to} onClick={cta.onClick} className={heroPrimaryBtn}>
                  {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
                </PublicLink>
                <button
                  type="button"
                  onClick={onOpenContact}
                  className="inline-flex h-12 min-h-[44px] items-center justify-center rounded-none border border-enterprise-border-strong bg-enterprise-bg/60 px-6 text-sm font-medium text-enterprise-text transition-colors duration-fast hover:border-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:min-h-0"
                >
                  {t('landing.hero.enterpriseCta')}
                </button>
              </>
            ) : (
              <button type="button" onClick={onOpenContact} className={heroPrimaryBtn}>
                {t('landing.contactCta')} <span aria-hidden="true" className="landing-chev ml-1.5">→</span>
              </button>
            )}
            {onWatchDemo ? (
              <button
                type="button"
                onClick={onWatchDemo}
                className="inline-flex h-12 min-h-[44px] items-center justify-center px-3 text-sm font-medium text-enterprise-muted transition-colors duration-fast hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:min-h-0"
              >
                <Play className="mr-2 h-3.5 w-3.5 fill-current text-enterprise-indigo" aria-hidden="true" />
                {t('landing.hero.watchDemo')}
              </button>
            ) : null}
          </div>

          <ModelFamilyGrid />
        </div>
      </div>

      {activeProof ? (
        <div className="landing-cinema-proof relative z-10 border-t border-enterprise-border">
          <div className={`${railInner} grid items-center gap-3.5 py-4 lg:grid-cols-[auto_1fr_auto] lg:gap-8 lg:py-4.5`}>
            <a
              href="#mechanism-benchmarks"
              aria-label={String(t('landing.hero.proofStrip.jumpLabel'))}
              className="inline-flex items-center gap-2.5 text-xs font-medium tracking-wide text-enterprise-indigo transition-colors duration-fast hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <span aria-hidden="true" className="landing-proof-dot" />
              <span>{t('landing.hero.proofStrip.badge')}</span>
            </a>

            <a
              href="#mechanism-benchmarks"
              key={proofIndex}
              className="motion-fade flex flex-wrap items-baseline gap-x-5 gap-y-1.5 text-left transition-opacity duration-fast hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo lg:justify-center"
            >
              <span className="font-sans text-sm text-enterprise-muted">{activeProof.scene}</span>
              <span className="inline-flex items-baseline gap-2.5 font-mono">
                <span className="text-sm text-enterprise-subtle line-through tabular-nums">{activeProof.old}</span>
                <span className="text-xl font-bold tracking-tight tabular-nums text-enterprise-text sm:text-2xl">{activeProof.tuned}</span>
                <span className="text-xs font-semibold tabular-nums text-enterprise-success sm:text-sm">{activeProof.delta}</span>
              </span>
              <span className="font-sans text-xs text-enterprise-subtle lg:border-l lg:border-enterprise-border-strong lg:pl-5">
                {activeProof.promise}
              </span>
            </a>

            <div className="flex items-center gap-1.5" role="group" aria-label={String(t('landing.hero.proofStrip.switchLabel'))}>
              {proofs.map((item, idx) => {
                const active = idx === proofIndex
                return (
                  <button
                    key={item.scene}
                    type="button"
                    aria-pressed={active}
                    aria-label={item.scene}
                    onClick={() => {
                      setProofPaused(true)
                      setProofIndex(idx)
                    }}
                    className={`h-1 rounded-none transition-all duration-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${
                      active ? 'w-9 bg-enterprise-indigo' : 'w-5 bg-enterprise-border-strong hover:bg-enterprise-subtle'
                    }`}
                  />
                )
              })}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
