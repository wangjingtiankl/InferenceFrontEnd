import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Rocket, ScanSearch, SlidersHorizontal, Upload } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ClosedLoopFigure } from '@/components/ClosedLoopFigure'
import { RevealGrid, SectionHeader } from './chrome'
import { BENCHMARK_PROOFS, sectionIndex } from './content'
import { landingFrame, landingSection, segmentedBtn, segmentedBtnActive, segmentedTrack } from './shared'

const STEPS: ReadonlyArray<{ icon: LucideIcon; titleKey: string; descKey: string }> = [
  { icon: Upload, titleKey: 'stepImport.title', descKey: 'stepImport.desc' },
  { icon: SlidersHorizontal, titleKey: 'stepTrainEval.title', descKey: 'stepTrainEval.desc' },
  { icon: ScanSearch, titleKey: 'stepSizing.title', descKey: 'stepSizing.desc' },
  { icon: Rocket, titleKey: 'stepDeploy.title', descKey: 'stepDeploy.desc' },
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
  const scenarioTabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const currentProof = BENCHMARK_PROOFS[activeScenario] ?? BENCHMARK_PROOFS[0]!
  const currentMetricText = String(t(`landing.mechanism.benchmark.${currentProof.metricKey}`))
  const currentMetricParts = currentMetricText.split(' · ')
  const currentBars = SCENARIO_BARS[activeScenario] ?? SCENARIO_BARS[0]!
  const currentDeliverables = String(t(`landing.mechanism.benchmark.${currentProof.deliverableKey}`)).split(' · ')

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

            <RevealGrid className="mt-8 grid gap-x-6 gap-y-6 sm:grid-cols-2">
              {STEPS.map((s, i) => {
                const Icon = s.icon
                return (
                  <div
                    key={s.titleKey}
                    className="min-w-0 border-t border-enterprise-border pt-3.5"
                  >
                    <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-enterprise-subtle" aria-hidden="true" />
                      <span className="font-medium text-enterprise-indigo">{String(i + 1).padStart(2, '0')}</span>
                    </div>
                    <h3 className="mt-2.5 font-serif text-base font-semibold leading-tight tracking-tight text-enterprise-text sm:text-lg">
                      {t(`landing.mechanism.${s.titleKey}`)}
                    </h3>
                    <p className="mt-1.5 text-sm leading-6 text-enterprise-muted">{t(`landing.mechanism.${s.descKey}`)}</p>
                  </div>
                )
              })}
            </RevealGrid>

            <p className="mt-6 text-xs leading-5 text-enterprise-subtle">
              <span className="mr-2 font-medium text-enterprise-muted">{t('landing.mechanism.scaleLimits.title')}</span>
              {t('landing.mechanism.scaleLimits.families')} {t('landing.mechanism.scaleLimits.fineTuneBase')}
            </p>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <ClosedLoopFigure />
          </div>
        </div>

        <div id="mechanism-benchmarks" className="landing-panel mt-12 scroll-mt-24 border border-enterprise-border bg-enterprise-surface">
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
                    className={`${selected ? segmentedBtnActive : segmentedBtn} h-7 gap-1.5 px-2.5`}
                  >
                    <span className="font-mono text-[11px] tabular-nums opacity-75">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-sans text-xs">{t(`landing.mechanism.benchmark.${row.tabKey}`)}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div
            key={activeScenario}
            role="tabpanel"
            id={`scenario-panel-${activeScenario}`}
            aria-labelledby={`scenario-tab-${activeScenario}`}
            className="motion-fade grid gap-6 px-5 py-6 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-10"
          >
            <div className="min-w-0 lg:col-span-5">
              <h4 className="font-serif text-xl font-semibold leading-snug tracking-tight text-enterprise-text">
                {t(`landing.mechanism.benchmark.${currentProof.scenarioKey}`)}
              </h4>
              <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-muted">
                {t(`landing.mechanism.benchmark.${currentProof.modelKey}`)}
              </p>
              <p className="mt-4 font-sans text-xs leading-5 text-enterprise-subtle">
                {currentDeliverables.join(' · ')}
              </p>
            </div>

            <div className="min-w-0 space-y-4 border-t border-enterprise-border pt-5 lg:col-span-7 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
              <div className="flex items-center justify-end gap-4 font-sans text-xs text-enterprise-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 bg-enterprise-dim" />
                  {t('landing.mechanism.benchmark.baseLabel')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 bg-enterprise-indigo" />
                  {t('landing.mechanism.benchmark.tunedLabel')}
                </span>
              </div>

              {currentMetricParts.map((part, i) => {
                const bar = currentBars[i]
                const delta = bar ? (bar.tuned - bar.base).toFixed(1).replace(/\.0$/, '') : null
                const metricName = part.replace(/\s*\d+(?:\.\d+)?%\s*→\s*\d+(?:\.\d+)?%\s*$/, '').trim()
                return (
                  <div key={part} className="border border-enterprise-border bg-enterprise-bg p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-sans text-xs font-semibold text-enterprise-text sm:text-sm">
                        {metricName || part}
                      </p>
                      {delta ? (
                        <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-indigo">
                          +{delta} pp
                        </span>
                      ) : null}
                    </div>
                    {bar ? (
                      <div className="mt-3 space-y-2">
                        <div className="flex items-center gap-3">
                          <span className="w-16 shrink-0 font-sans text-xs text-enterprise-subtle">
                            {t('landing.mechanism.benchmark.baseLabel')}
                          </span>
                          <div className="h-2 flex-1 bg-enterprise-surface">
                            <div
                              className="h-full bg-enterprise-dim transition-all duration-base motion-reduce:transition-none"
                              style={{ width: `${bar.base}%` }}
                            />
                          </div>
                          <span className="w-12 shrink-0 text-right font-mono text-xs tabular-nums text-enterprise-muted">
                            {bar.base.toFixed(1)}%
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="w-16 shrink-0 font-sans text-xs font-medium text-enterprise-text">
                            {t('landing.mechanism.benchmark.tunedLabel')}
                          </span>
                          <div className="h-2 flex-1 bg-enterprise-surface">
                            <div
                              className="h-full bg-enterprise-indigo transition-all duration-base motion-reduce:transition-none"
                              style={{ width: `${bar.tuned}%` }}
                            />
                          </div>
                          <span className="w-12 shrink-0 text-right font-mono text-xs font-semibold tabular-nums text-enterprise-text">
                            {bar.tuned.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="border-t border-enterprise-border bg-enterprise-bg px-5 py-2.5 sm:px-6">
            <p className="text-xs text-enterprise-subtle">{t('landing.mechanism.benchmark.note')}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
