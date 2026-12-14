import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Rocket, ScanSearch, Upload } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { RevealGrid, SectionHeader } from './chrome'
import { BENCHMARK_PROOFS, sectionIndex } from './content'
import { blueprintLabel, sectionShell, tileIcon } from './shared'

const STEPS: ReadonlyArray<{ icon: LucideIcon; titleKey: string; descKey: string }> = [
  { icon: Upload, titleKey: 'stepImport.title', descKey: 'stepImport.desc' },
  { icon: ScanSearch, titleKey: 'stepSizing.title', descKey: 'stepSizing.desc' },
  { icon: Rocket, titleKey: 'stepDeploy.title', descKey: 'stepDeploy.desc' },
]

const SCENARIO_BARS: ReadonlyArray<ReadonlyArray<{ base: number; tuned: number }>> = [
  [
    { base: 64.5, tuned: 91.0 },
    { base: 71, tuned: 98 },
  ],
  [
    { base: 68.0, tuned: 89.3 },
    { base: 58, tuned: 93 },
  ],
  [
    { base: 61.0, tuned: 88.5 },
    { base: 66, tuned: 94 },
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
    <section id="mechanism" aria-labelledby="mechanism-title" className={sectionShell}>
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.mechanism.eyebrow'))}
          index={sectionIndex('mechanism')}
          title={String(t('landing.mechanism.title'))}
          subtitle={String(t('landing.mechanism.subtitle'))}
          titleId="mechanism-title"
        />

        <RevealGrid className="mt-10 grid gap-px border border-enterprise-border bg-enterprise-border lg:grid-cols-3">
          {STEPS.map((s, i) => {
            const Icon = s.icon
            return (
              <div
                key={s.titleKey}
                className="group relative flex min-w-0 flex-col bg-enterprise-surface p-5 transition-colors duration-fast hover:bg-enterprise-raised sm:p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={tileIcon}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-enterprise-indigo">
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    {i < STEPS.length - 1 ? (
                      <span aria-hidden="true" className="hidden text-enterprise-subtle lg:inline">→</span>
                    ) : null}
                  </div>
                </div>
                <h3 className="mt-4 font-serif text-lg font-semibold leading-tight tracking-tight text-enterprise-text">
                  {t(`landing.mechanism.${s.titleKey}`)}
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-enterprise-muted">{t(`landing.mechanism.${s.descKey}`)}</p>
              </div>
            )
          })}
        </RevealGrid>

        <p className="mt-3.5 text-xs leading-6 text-enterprise-subtle sm:text-sm">
          <span className="mr-2 font-medium text-enterprise-muted">{t('landing.mechanism.scaleLimits.title')}</span>
          {t('landing.mechanism.scaleLimits.families')} {t('landing.mechanism.scaleLimits.fineTuneBase')}
        </p>

        <div className="mt-12 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-bg px-5 py-3.5 sm:px-6">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-xs font-medium text-enterprise-indigo">
                {t('landing.mechanism.benchmark.badge')}
              </span>
              <h3 className="font-sans text-sm font-semibold text-enterprise-text sm:text-base">
                {t('landing.mechanism.benchmark.title')}
              </h3>
              <span className="hidden text-xs text-enterprise-subtle xl:inline">
                {t('landing.mechanism.benchmark.note')}
              </span>
            </div>

            <div
              role="tablist"
              aria-label={String(t('landing.mechanism.benchmark.tabLabel'))}
              className="inline-flex border border-enterprise-border bg-enterprise-surface p-0.5"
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
                    className={`px-2.5 py-1 font-mono text-xs tabular-nums transition-colors duration-fast focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-enterprise-indigo ${
                      selected
                        ? 'bg-enterprise-indigo text-enterprise-on-accent'
                        : 'text-enterprise-muted hover:text-enterprise-text'
                    }`}
                  >
                    {String(idx + 1).padStart(2, '0')}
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
            className="motion-fade grid gap-6 px-5 py-5 sm:px-6 sm:py-6 lg:grid-cols-12 lg:items-center lg:gap-8"
          >
            <div className="min-w-0 lg:col-span-5">
              <p className={blueprintLabel}>{t('landing.mechanism.benchmark.colScenario')}</p>
              <h4 className="mt-1.5 font-serif text-lg font-semibold leading-snug tracking-tight text-enterprise-text sm:text-xl">
                {t(`landing.mechanism.benchmark.${currentProof.scenarioKey}`)}
              </h4>
              <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-muted">
                {t(`landing.mechanism.benchmark.${currentProof.modelKey}`)}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-sans text-xs text-enterprise-subtle">
                  {t('landing.mechanism.benchmark.colDeliverable')}:
                </span>
                {currentDeliverables.map((chip) => (
                  <span
                    key={chip}
                    className="border border-enterprise-border bg-enterprise-bg px-2 py-0.5 font-sans text-xs text-enterprise-muted"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            <div className="min-w-0 space-y-4 border-t border-enterprise-border pt-5 lg:col-span-7 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className={blueprintLabel}>{t('landing.mechanism.benchmark.colMetric')}</p>
                <div className="flex items-center gap-4 font-sans text-xs text-enterprise-subtle">
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-2 w-2 bg-enterprise-dim" />
                    {t('landing.mechanism.benchmark.baseLabel')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-2 w-2 bg-enterprise-indigo" />
                    {t('landing.mechanism.benchmark.tunedLabel')}
                  </span>
                </div>
              </div>

              {currentMetricParts.map((part, i) => {
                const bar = currentBars[i]
                const delta = bar ? (bar.tuned - bar.base).toFixed(1).replace(/\.0$/, '') : null
                return (
                  <div key={part}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-mono text-xs font-medium tabular-nums text-enterprise-text sm:text-sm">
                        {part}
                      </p>
                      {delta ? (
                        <span className="font-mono text-xs font-semibold tabular-nums text-enterprise-indigo">
                          +{delta}%
                        </span>
                      ) : null}
                    </div>
                    {bar ? (
                      <div className="mt-2 space-y-1.5">
                        <div className="h-1.5 w-full bg-enterprise-bg">
                          <div
                            className="h-full bg-enterprise-dim transition-all duration-base motion-reduce:transition-none"
                            style={{ width: `${bar.base}%` }}
                          />
                        </div>
                        <div className="h-1.5 w-full bg-enterprise-bg">
                          <div
                            className="h-full bg-enterprise-indigo transition-all duration-base motion-reduce:transition-none"
                            style={{ width: `${bar.tuned}%` }}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              })}
              <p className="text-xs text-enterprise-subtle xl:hidden">
                {t('landing.mechanism.benchmark.note')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
