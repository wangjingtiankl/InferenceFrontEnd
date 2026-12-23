import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Rocket, ScanSearch, SlidersHorizontal, Upload } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { ClosedLoopFigure } from '@/components/ClosedLoopFigure'
import type { ClosedLoopStageKey } from '@/components/closedLoop/engine'
import { BenchmarkChart } from './BenchmarkChart'
import { RevealGrid, SectionHeader } from './chrome'
import { BENCHMARK_PROOFS, sectionIndex } from './content'
import { EASE_EDITORIAL, SPRING_SNAPPY, SpotlightFrame } from './fx/primitives'
import { landingFrame, landingSection, segmentedTrack } from './shared'

const STEPS: ReadonlyArray<{
  icon: LucideIcon
  titleKey: string
  descKey: string
  stage: ClosedLoopStageKey
}> = [
  { icon: Upload, titleKey: 'stepImport.title', descKey: 'stepImport.desc', stage: 'train' },
  { icon: SlidersHorizontal, titleKey: 'stepTrainEval.title', descKey: 'stepTrainEval.desc', stage: 'eval' },
  { icon: ScanSearch, titleKey: 'stepSizing.title', descKey: 'stepSizing.desc', stage: 'deploy' },
  { icon: Rocket, titleKey: 'stepDeploy.title', descKey: 'stepDeploy.desc', stage: 'deploy' },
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

export function MechanismSection() {
  const { t } = useTranslation()
  const [activeScenario, setActiveScenario] = useState(0)
  const [liveStage, setLiveStage] = useState<ClosedLoopStageKey>('train')
  const [hoveredStep, setHoveredStep] = useState<number | null>(null)
  const [pinnedStep, setPinnedStep] = useState<number | null>(null)
  const scenarioTabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const currentProof = BENCHMARK_PROOFS[activeScenario] ?? BENCHMARK_PROOFS[0]!
  const currentMetricText = String(t(`landing.mechanism.benchmark.${currentProof.metricKey}`))
  const currentMetricParts = currentMetricText.split(' · ')
  const currentBars = SCENARIO_BARS[activeScenario] ?? SCENARIO_BARS[0]!

  const controlledStep = hoveredStep ?? pinnedStep
  const focusedStage: ClosedLoopStageKey | null =
    controlledStep !== null ? (STEPS[controlledStep]?.stage ?? null) : null
  const activeStepIndex =
    controlledStep !== null
      ? controlledStep
      : liveStage === 'train'
        ? 0
        : liveStage === 'eval'
          ? 1
          : 3

  const chartMetrics = currentMetricParts.map((part, i) => {
    const bar = currentBars[i] ?? { base: 60, tuned: 90 }
    const metricName = part.replace(/\s*\d+(?:\.\d+)?%\s*→\s*\d+(?:\.\d+)?%\s*$/, '').trim()
    return {
      name: metricName || part,
      base: bar.base,
      tuned: bar.tuned,
    }
  })

  const onScenarioKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = BENCHMARK_PROOFS.length - 1
    let next: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = index === last ? 0 : index + 1
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = index === 0 ? last : index - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    if (next === null) return
    event.preventDefault()
    setActiveScenario(next)
    scenarioTabRefs.current[next]?.focus()
  }

  return (
    <section id="mechanism" aria-labelledby="mechanism-title" className={landingSection}>
      <div className={landingFrame}>
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="min-w-0 lg:col-span-6">
            <SectionHeader
              eyebrow={String(t('landing.mechanism.eyebrow'))}
              index={sectionIndex('mechanism')}
              title={String(t('landing.mechanism.title'))}
              subtitle={String(t('landing.mechanism.subtitle'))}
              titleId="mechanism-title"
            />

            <RevealGrid className="mt-8 grid gap-x-4 gap-y-4 sm:grid-cols-2">
              {STEPS.map((s, i) => {
                const Icon = s.icon
                const isActive = activeStepIndex === i
                const isPinned = pinnedStep === i
                return (
                  <div
                    key={s.titleKey}
                    onMouseEnter={() => setHoveredStep(i)}
                    onMouseLeave={() => setHoveredStep(null)}
                    onClick={() => setPinnedStep((prev) => (prev === i ? null : i))}
                    className={`relative min-w-0 cursor-pointer border-t-2 px-3 pt-3.5 pb-3 transition-colors duration-fast ${
                      isActive
                        ? 'border-enterprise-border bg-enterprise-indigo/[0.06]'
                        : 'border-enterprise-border bg-transparent hover:border-enterprise-indigo/50 hover:bg-enterprise-raised/30'
                    }`}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId="mechanism-step-rail"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute -top-[2px] left-0 right-0 h-[2px] bg-enterprise-indigo"
                      />
                    ) : null}
                    <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
                      <span className="inline-flex items-center gap-2">
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-fast ${
                            isActive ? 'scale-110 text-enterprise-indigo' : 'text-enterprise-indigo/80'
                          }`}
                          aria-hidden="true"
                        />
                        <span className={`font-medium ${isActive ? 'text-enterprise-indigo' : 'text-enterprise-subtle'}`}>
                          {String(i + 1).padStart(2, '0')}
                        </span>
                      </span>
                      {isActive ? (
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 shrink-0 ${isPinned ? 'bg-enterprise-success' : 'bg-enterprise-indigo landing-status-pulse'}`}
                        />
                      ) : null}
                    </div>
                    <h3 className="mt-2 font-sans text-base font-semibold leading-snug tracking-tight text-enterprise-text">
                      {t(`landing.mechanism.${s.titleKey}`)}
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-enterprise-muted">{t(`landing.mechanism.${s.descKey}`)}</p>
                  </div>
                )
              })}
            </RevealGrid>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <SpotlightFrame>
              <ClosedLoopFigure
                onActiveStageChange={setLiveStage}
                focusedStage={focusedStage}
              />
            </SpotlightFrame>
          </div>
        </div>

        <SpotlightFrame id="mechanism-benchmarks" className="landing-panel mt-14 scroll-mt-24 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-bg px-5 py-3 sm:px-6">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-xs font-medium text-enterprise-indigo">
                {t('landing.mechanism.benchmark.badge')}
              </span>
              <h3 className="font-sans text-sm font-semibold text-enterprise-text">
                {t('landing.mechanism.benchmark.title')}
              </h3>
            </div>

            <div
              role="tablist"
              aria-label={String(t('landing.mechanism.benchmark.tabLabel'))}
              className={`${segmentedTrack} flex-wrap`}
            >
              {BENCHMARK_PROOFS.map((row, idx) => {
                const selected = idx === activeScenario
                return (
                  <button
                    key={row.scenarioKey}
                    ref={(node) => {
                      scenarioTabRefs.current[idx] = node
                    }}
                    type="button"
                    role="tab"
                    id={`scenario-tab-${idx}`}
                    aria-selected={selected}
                    aria-controls={`scenario-panel-${idx}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveScenario(idx)}
                    onKeyDown={(event) => onScenarioKeyDown(event, idx)}
                    className={`relative inline-flex h-7 min-h-[36px] items-center justify-center gap-1.5 rounded-none px-2.5 font-sans text-xs tracking-wide transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none sm:min-h-0 ${
                      selected
                        ? 'font-semibold text-enterprise-text'
                        : 'font-medium text-enterprise-muted hover:text-enterprise-text'
                    }`}
                  >
                    {selected ? (
                      <motion.span
                        layoutId="benchmark-tab-pill"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-0 border-b-2 border-b-enterprise-indigo bg-enterprise-raised"
                      />
                    ) : null}
                    <span className="relative z-10 font-mono text-[11px] tabular-nums opacity-75">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="relative z-10 font-sans text-xs">{t(`landing.mechanism.benchmark.${row.tabKey}`)}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div
            role="tabpanel"
            id={`scenario-panel-${activeScenario}`}
            aria-labelledby={`scenario-tab-${activeScenario}`}
            className="grid gap-6 px-5 py-6 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-8"
          >
            <div className="min-w-0 lg:col-span-4">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeScenario}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                >
                  <h4 className="font-serif text-xl font-semibold leading-snug tracking-tight text-enterprise-text">
                    {t(`landing.mechanism.benchmark.${currentProof.scenarioKey}`)}
                  </h4>
                  <p className="mt-2 font-mono text-xs leading-5 text-enterprise-subtle">
                    {t(`landing.mechanism.benchmark.${currentProof.modelKey}`)}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="min-w-0 lg:col-span-8">
              <BenchmarkChart
                metrics={chartMetrics}
                baseLabel={String(t('landing.mechanism.benchmark.baseLabel'))}
                tunedLabel={String(t('landing.mechanism.benchmark.tunedLabel'))}
                chartAria={String(t('landing.mechanism.benchmark.chartAria'))}
              />
            </div>
          </div>

          <div className="border-t border-enterprise-border bg-enterprise-bg px-5 py-2.5 sm:px-6">
            <p className="text-xs text-enterprise-subtle">{t('landing.mechanism.benchmark.note')}</p>
          </div>
        </SpotlightFrame>
      </div>
    </section>
  )
}
