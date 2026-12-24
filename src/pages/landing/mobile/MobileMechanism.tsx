import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Rocket, ScanSearch, ShieldCheck, SlidersHorizontal, Upload } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from 'motion/react'
import { motionSafeScrollBehavior, prefersReducedMotion } from '@/lib/motion'
import { BENCHMARK_PROOFS, sectionIndex } from '../content'
import { EASE_EDITORIAL } from '../fx/primitives'
import { MobileMechanismStage } from './MobileMechanismStage'
import { MobileSectionHead, mobileFrame } from './MobilePrimitives'

const STEPS: ReadonlyArray<{
  icon: LucideIcon
  num: string
  titleKey: string
  descKey: string
  tagKey: 'stepTagImport' | 'stepTagTrain' | 'stepTagSizing' | 'stepTagDeploy'
}> = [
  { icon: Upload, num: '01', titleKey: 'stepImport.title', descKey: 'stepImport.desc', tagKey: 'stepTagImport' },
  { icon: SlidersHorizontal, num: '02', titleKey: 'stepTrainEval.title', descKey: 'stepTrainEval.desc', tagKey: 'stepTagTrain' },
  { icon: ScanSearch, num: '03', titleKey: 'stepSizing.title', descKey: 'stepSizing.desc', tagKey: 'stepTagSizing' },
  { icon: Rocket, num: '04', titleKey: 'stepDeploy.title', descKey: 'stepDeploy.desc', tagKey: 'stepTagDeploy' },
]

const SCENARIO_BARS: ReadonlyArray<ReadonlyArray<{ base: number; tuned: number }>> = [
  [
    { base: 68.0, tuned: 89.3 },
    { base: 58, tuned: 93 },
  ],
  [
    { base: 61.0, tuned: 88.5 },
    { base: 66, tuned: 94 },
  ],
  [
    { base: 64.5, tuned: 91.0 },
    { base: 71, tuned: 98 },
  ],
]

export function MobileMechanism() {
  const { t } = useTranslation()
  const reduced = prefersReducedMotion()
  const stageRef = useRef<HTMLDivElement | null>(null)
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const scrollStepRef = useRef(0)
  const manualLockedRef = useRef(false)
  const manualLockTimerRef = useRef<number | null>(null)
  const [activeStep, setActiveStep] = useState(0)
  const [gateLit, setGateLit] = useState(false)
  const [activeCard, setActiveCard] = useState(0)

  useEffect(() => {
    return () => {
      if (manualLockTimerRef.current !== null) window.clearTimeout(manualLockTimerRef.current)
    }
  }, [])

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start start', 'end end'],
  })
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 210, damping: 32, restDelta: 0.001 })

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (reduced || manualLockedRef.current) return
    const nextStep = latest < 0.25 ? 0 : latest < 0.5 ? 1 : latest < 0.75 ? 2 : 3
    if (nextStep !== scrollStepRef.current) {
      scrollStepRef.current = nextStep
      setActiveStep(nextStep)
    }
    const hitGate = latest >= 0.36 && latest <= 0.68
    if (hitGate !== gateLit) setGateLit(hitGate)
  })

  const onStepSelect = (idx: number) => {
    scrollStepRef.current = idx
    setActiveStep(idx)
    setGateLit(idx === 1 || idx === 2)
    if (reduced) return
    const stage = stageRef.current
    if (!stage || typeof window === 'undefined') return
    const travel = stage.offsetHeight - window.innerHeight
    if (travel <= 24) return
    manualLockedRef.current = true
    if (manualLockTimerRef.current !== null) window.clearTimeout(manualLockTimerRef.current)
    manualLockTimerRef.current = window.setTimeout(() => {
      manualLockedRef.current = false
      manualLockTimerRef.current = null
    }, 680)
    const stageTop = stage.getBoundingClientRect().top + window.scrollY
    const targetRatio = (idx + 0.5) / STEPS.length
    const targetY = Math.max(0, Math.round(stageTop + travel * targetRatio))
    window.scrollTo?.({ top: targetY, behavior: motionSafeScrollBehavior() })
  }

  const onSnapScroll = () => {
    const el = scrollerRef.current
    if (!el || el.clientWidth <= 0) return
    const first = el.firstElementChild as HTMLElement | null
    const step = first ? first.offsetWidth + 14 : el.clientWidth * 0.84
    const idx = Math.max(0, Math.min(BENCHMARK_PROOFS.length - 1, Math.round(el.scrollLeft / Math.max(1, step))))
    if (idx !== activeCard) setActiveCard(idx)
  }

  const scrollToCard = (idx: number) => {
    const el = scrollerRef.current
    if (!el) return
    const first = el.firstElementChild as HTMLElement | null
    const step = first ? first.offsetWidth + 14 : el.clientWidth * 0.84
    setActiveCard(idx)
    el.scrollTo?.({ left: idx * step, behavior: motionSafeScrollBehavior() })
  }

  const showGateHot = gateLit || activeStep === 1 || activeStep === 2

  return (
    <section
      id="mechanism"
      aria-labelledby="mechanism-title"
      className="scroll-mt-14 border-b border-enterprise-border bg-enterprise-bg"
    >
      <div className={`${mobileFrame} pb-6 pt-16`}>
        <MobileSectionHead
          index={sectionIndex('mechanism')}
          eyebrow={String(t('landing.mechanism.eyebrow'))}
          title={String(t('landing.mechanism.title'))}
          subtitle={String(t('landing.mechanism.subtitle'))}
          titleId="mechanism-title"
        />
      </div>

      <div ref={stageRef} className={reduced ? `${mobileFrame} pb-12` : 'relative h-[185vh]'}>
        <div
          className={
            reduced
              ? 'space-y-4'
              : `${mobileFrame} ldg-m-mech-sticky sticky top-14 flex h-[calc(100svh-3.5rem)] flex-col justify-center gap-4 pb-20 pt-3`
          }
        >
          {!reduced ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 font-mono text-xs">
                <span className="inline-flex items-center gap-2 text-enterprise-indigo">
                  <span aria-hidden="true" className="h-1.5 w-1.5 bg-enterprise-indigo landing-status-pulse" />
                  <span className="font-semibold tabular-nums">{`${String(activeStep + 1).padStart(2, '0')} / 04`}</span>
                  <span className="font-sans text-enterprise-muted">{t('landing.mobile.stickyLabel')}</span>
                </span>
                <span className="text-enterprise-subtle">{t('landing.mobile.stickyHint')}</span>
              </div>
              <div className="h-[2px] w-full overflow-hidden bg-enterprise-border">
                <motion.div
                  aria-hidden="true"
                  style={{ scaleX: smoothProgress, transformOrigin: 'left' }}
                  className="ldg-bar-indigo h-full w-full"
                />
              </div>
            </div>
          ) : null}

          <MobileMechanismStage activeStep={activeStep} gateHot={showGateHot} />

          <div className="relative py-0.5">
            {!reduced ? (
              <div aria-hidden="true" className="absolute bottom-5 left-[15px] top-5 w-[2px] bg-enterprise-border">
                <motion.div
                  style={{ scaleY: smoothProgress, transformOrigin: 'top' }}
                  className="ldg-m-rail-beam h-full w-full"
                />
              </div>
            ) : null}

            <ol className="ldg-m-mech-list space-y-2.5 sm:space-y-3.5">
              {STEPS.map((s, idx) => {
                const Icon = s.icon
                const isActive = reduced || activeStep === idx
                const isPassed = !reduced && idx < activeStep
                const showGateBefore = idx === 2
                return (
                  <li key={s.num} className="space-y-2.5 sm:space-y-3.5">
                    {showGateBefore ? (
                      <div className="relative pl-11">
                        <span
                          aria-hidden="true"
                          className={`absolute left-[8px] top-1/2 flex h-4 w-4 -translate-y-1/2 items-center justify-center border bg-enterprise-bg transition-colors duration-base ${
                            showGateHot ? 'border-enterprise-success' : 'border-enterprise-success/45'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 bg-enterprise-success ${showGateHot ? 'ldg-breathe' : 'opacity-60'}`} />
                        </span>
                        <div className={`ldg-m-gate flex items-center justify-between gap-2 px-3 py-1.5 transition-shadow duration-base ${showGateHot ? 'ldg-m-gate-hot' : ''}`}>
                          <span className="inline-flex min-w-0 items-center gap-2 font-mono text-xs font-semibold text-enterprise-success">
                            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{t('landing.hero.closedLoop.gateFront')}</span>
                          </span>
                          <span className="shrink-0 font-mono text-xs text-enterprise-text">
                            {showGateHot ? t('landing.mobile.stickyGateHit') : t('landing.hero.closedLoop.gateBack')}
                          </span>
                        </div>
                      </div>
                    ) : null}

                    <div
                      className={`relative pl-11 transition-opacity duration-base ${
                        isActive ? 'opacity-100' : isPassed ? 'opacity-75' : 'opacity-50'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-0.5 flex h-8 w-8 items-center justify-center border bg-enterprise-bg transition-all duration-base ${
                          isActive
                            ? 'ldg-m-step-active border-enterprise-indigo text-enterprise-indigo'
                            : isPassed
                              ? 'border-enterprise-indigo/55 text-enterprise-indigo/80'
                              : 'border-enterprise-border-strong text-enterprise-subtle'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <button
                        type="button"
                        aria-expanded={isActive}
                        aria-controls={`mobile-mech-step-${s.num}`}
                        onClick={() => onStepSelect(idx)}
                        className="flex min-h-9 w-full items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                      >
                        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className={`font-mono text-xs font-semibold tabular-nums ${isActive ? 'text-enterprise-indigo' : 'text-enterprise-subtle'}`}>
                            {s.num}
                          </span>
                          <h3 className={`font-sans tracking-tight text-enterprise-text transition-all duration-fast ${isActive ? 'text-base font-semibold leading-snug sm:text-lg' : 'text-[15px] font-medium leading-snug'}`}>
                            {t(`landing.mechanism.${s.titleKey}`)}
                          </h3>
                          {isActive ? (
                            <span className="border border-enterprise-indigo/35 bg-enterprise-indigo/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-enterprise-indigo">
                              {t(`landing.mobile.${s.tagKey}`)}
                            </span>
                          ) : null}
                        </span>
                        {!reduced ? (
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 transition-transform duration-fast ${
                              isActive ? 'rotate-180 text-enterprise-indigo' : 'text-enterprise-subtle'
                            }`}
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>

                      <AnimatePresence initial={false}>
                        {isActive ? (
                          <motion.div
                            id={`mobile-mech-step-${s.num}`}
                            initial={reduced ? false : { opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={reduced ? undefined : { opacity: 0, height: 0 }}
                            transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                            className="overflow-hidden"
                          >
                            <p className="pt-1 font-sans text-sm leading-6 text-enterprise-muted">
                              {t(`landing.mechanism.${s.descKey}`)}
                            </p>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </div>

      <div id="mechanism-benchmarks" className="border-t border-enterprise-border py-14 scroll-mt-20">
        <div className={`${mobileFrame} flex items-end justify-between gap-3`}>
          <div>
            <span className="font-mono text-xs font-medium text-enterprise-indigo">
              {t('landing.mechanism.benchmark.badge')}
            </span>
            <h3 className="mt-1 font-serif text-2xl font-bold tracking-tight text-enterprise-text">
              {t('landing.mechanism.benchmark.title')}
            </h3>
          </div>
          <span className="shrink-0 font-mono text-xs text-enterprise-subtle">
            {t('landing.mobile.swipeHint')}
          </span>
        </div>

        <div
          ref={scrollerRef}
          onScroll={onSnapScroll}
          className="ldg-m-snap mx-auto mt-6 max-w-[840px] pb-1"
          aria-label={String(t('landing.mechanism.benchmark.tabLabel'))}
        >
          {BENCHMARK_PROOFS.map((proof, idx) => {
            const metricParts = String(t(`landing.mechanism.benchmark.${proof.metricKey}`)).split(' · ')
            const bars = SCENARIO_BARS[idx] ?? SCENARIO_BARS[0]!
            const headlineDelta = (bars[0]!.tuned - bars[0]!.base).toFixed(1).replace(/\.0$/, '')
            return (
              <motion.article
                key={proof.scenarioKey}
                initial={reduced ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.46, delay: idx * 0.05, ease: EASE_EDITORIAL }}
                className="ldg-m-slab-hot flex w-[84vw] max-w-[348px] shrink-0 snap-start flex-col justify-between p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-xs">
                    <span className="inline-flex items-center gap-2 text-enterprise-indigo">
                      <span className="tabular-nums font-semibold">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="font-sans font-medium text-enterprise-text">
                        {t(`landing.mechanism.benchmark.${proof.tabKey}`)}
                      </span>
                    </span>
                    <span className="text-enterprise-subtle">
                      {t('landing.mechanism.benchmark.tunedLabel')}
                    </span>
                  </div>

                  <div className="mt-5 flex items-baseline gap-1.5 font-mono tabular-nums">
                    <span className="ldg-m-display-num font-semibold text-enterprise-success">
                      {`+${headlineDelta}`}
                    </span>
                    <span className="text-sm font-semibold text-enterprise-success/80">pp</span>
                  </div>

                  <h4 className="mt-3 font-sans text-base font-semibold leading-snug text-enterprise-text">
                    {t(`landing.mechanism.benchmark.${proof.scenarioKey}`)}
                  </h4>
                  <p className="mt-1 font-mono text-xs leading-5 text-enterprise-subtle">
                    {t(`landing.mechanism.benchmark.${proof.modelKey}`)}
                  </p>

                  <div className="mt-5 flex items-center gap-4 border-t border-enterprise-border/65 pt-3 font-sans text-[11px] text-enterprise-subtle">
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className="inline-block h-2 w-2 bg-enterprise-dim/85" />
                      <span>{t('landing.mechanism.benchmark.baseLabel')}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-enterprise-indigo">
                      <span aria-hidden="true" className="ldg-bar-indigo inline-block h-2 w-2" />
                      <span>{t('landing.mechanism.benchmark.tunedLabel')}</span>
                    </span>
                  </div>

                  <div className="mt-3.5 space-y-4">
                    {metricParts.map((part, mIdx) => {
                      const pair = bars[mIdx] ?? { base: 60, tuned: 90 }
                      const name = part.replace(/\s*\d+(?:\.\d+)?%\s*→\s*\d+(?:\.\d+)?%\s*$/, '').trim() || part
                      return (
                        <div key={name}>
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-sans text-enterprise-muted">{name}</span>
                            <span className="shrink-0 font-mono tabular-nums">
                              <span className="text-enterprise-subtle">{`${pair.base.toFixed(1)}%`}</span>
                              <span className="mx-1.5 text-enterprise-dim">→</span>
                              <span className="font-semibold text-enterprise-text">{`${pair.tuned.toFixed(1)}%`}</span>
                            </span>
                          </div>
                          <div className="ldg-m-ruler relative mt-2 h-2 w-full bg-enterprise-border/55" aria-hidden="true">
                            <div
                              style={{ width: `${pair.base}%` }}
                              className="absolute inset-y-0 left-0 bg-enterprise-dim/75"
                            />
                            <motion.div
                              initial={reduced ? false : { scaleX: 0 }}
                              whileInView={{ scaleX: 1 }}
                              viewport={{ once: true, amount: 0.4 }}
                              transition={{ duration: 0.55, delay: 0.1 + mIdx * 0.08, ease: EASE_EDITORIAL }}
                              style={{
                                left: `${pair.base}%`,
                                width: `${Math.max(2, pair.tuned - pair.base)}%`,
                                transformOrigin: 'left',
                              }}
                              className="ldg-bar-indigo ldg-bar-sheen absolute inset-y-0"
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <p className="mt-6 border-t border-enterprise-border/70 pt-3 font-mono text-xs text-enterprise-subtle">
                  {t(`landing.mechanism.benchmark.${proof.deliverableKey}`)}
                </p>
              </motion.article>
            )
          })}
        </div>

        <div className={`${mobileFrame} mt-4 space-y-2`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {BENCHMARK_PROOFS.map((p, idx) => (
                <button
                  key={p.scenarioKey}
                  type="button"
                  onClick={() => scrollToCard(idx)}
                  aria-label={String(t('landing.mobile.slideIndex', { current: idx + 1, total: BENCHMARK_PROOFS.length }))}
                  aria-pressed={idx === activeCard}
                  className="inline-flex h-7 items-center px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                >
                  <span
                    aria-hidden="true"
                    className={`block h-1 transition-all duration-base ${
                      idx === activeCard ? 'w-6 bg-enterprise-indigo' : 'w-2.5 bg-enterprise-border-strong'
                    }`}
                  />
                </button>
              ))}
            </div>
            <span className="font-mono text-xs tabular-nums text-enterprise-subtle">
              {`${String(activeCard + 1).padStart(2, '0')} / ${String(BENCHMARK_PROOFS.length).padStart(2, '0')}`}
            </span>
          </div>
          <p className="font-sans text-xs leading-5 text-enterprise-subtle">
            {t('landing.mechanism.benchmark.note')}
          </p>
        </div>
      </div>
    </section>
  )
}
