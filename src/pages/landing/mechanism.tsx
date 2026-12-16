import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Play, Rocket, ScanSearch, Upload } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { RevealGrid, SectionHeader } from './chrome'
import { BENCHMARK_PROOFS, sectionIndex } from './content'
import { sectionShell } from './shared'

const STEPS: ReadonlyArray<{ icon: LucideIcon; titleKey: string; descKey: string }> = [
  { icon: Upload, titleKey: 'stepImport.title', descKey: 'stepImport.desc' },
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

type PreviewView = 'quote' | 'eval'

const PREVIEW_VIEWS: ReadonlyArray<{ key: PreviewView; tabKey: string; pathKey: string; altKey: string; captionKey: string }> = [
  {
    key: 'quote',
    tabKey: 'quoteTab',
    pathKey: 'quotePath',
    altKey: 'quoteAlt',
    captionKey: 'quoteCaption',
  },
  {
    key: 'eval',
    tabKey: 'evalTab',
    pathKey: 'evalPath',
    altKey: 'evalAlt',
    captionKey: 'evalCaption',
  },
]

export function MechanismSection({ onWatchDemo }: { onWatchDemo?: () => void }) {
  const { t, i18n } = useTranslation()
  const lang: 'zh' | 'en' = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const [previewView, setPreviewView] = useState<PreviewView>('quote')
  const [activeScenario, setActiveScenario] = useState(0)
  const scenarioTabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const currentView = PREVIEW_VIEWS.find((v) => v.key === previewView) ?? PREVIEW_VIEWS[0]!
  const previewSrc =
    previewView === 'quote'
      ? `/media/console-deploy-quote.dark.${lang}.png`
      : `/media/console-eval-report.${lang}.png`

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

        <RevealGrid className="mt-12 grid gap-8 lg:grid-cols-3 lg:gap-10">
          {STEPS.map((s, i) => {
            const Icon = s.icon
            return (
              <div
                key={s.titleKey}
                className="min-w-0 border-t border-enterprise-border pt-5"
              >
                <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-enterprise-indigo">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{String(i + 1).padStart(2, '0')}</span>
                </div>
                <h3 className="mt-3 font-serif text-xl font-semibold leading-tight tracking-tight text-enterprise-text">
                  {t(`landing.mechanism.${s.titleKey}`)}
                </h3>
                <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t(`landing.mechanism.${s.descKey}`)}</p>
              </div>
            )
          })}
        </RevealGrid>

        <p className="mt-6 text-xs leading-5 text-enterprise-subtle">
          <span className="mr-2 font-medium text-enterprise-muted">{t('landing.mechanism.scaleLimits.title')}</span>
          {t('landing.mechanism.scaleLimits.families')} {t('landing.mechanism.scaleLimits.fineTuneBase')}
        </p>

        <div className="dark mt-14 overflow-hidden border border-enterprise-border bg-enterprise-bg text-enterprise-text">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="h-2 w-2 shrink-0 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
              <span className="truncate font-mono text-xs text-enterprise-muted">
                {t(`landing.mechanism.preview.${currentView.pathKey}`)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="tablist"
                aria-label={String(t('landing.mechanism.preview.tabLabel'))}
                className="inline-flex border border-enterprise-border bg-enterprise-bg p-0.5"
              >
                {PREVIEW_VIEWS.map((view) => {
                  const selected = view.key === previewView
                  return (
                    <button
                      key={view.key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setPreviewView(view.key)}
                      className={`px-3 py-1 font-sans text-xs font-medium transition-colors duration-fast focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-enterprise-indigo ${
                        selected
                          ? 'bg-enterprise-indigo text-enterprise-on-accent'
                          : 'text-enterprise-muted hover:text-enterprise-text'
                      }`}
                    >
                      {t(`landing.mechanism.preview.${view.tabKey}`)}
                    </button>
                  )
                })}
              </div>

              {onWatchDemo ? (
                <button
                  type="button"
                  onClick={onWatchDemo}
                  className="inline-flex items-center gap-1.5 border border-enterprise-border bg-enterprise-bg px-3 py-1.5 font-sans text-xs font-medium text-enterprise-text transition-colors duration-fast hover:border-enterprise-border-strong hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-enterprise-indigo"
                >
                  <Play className="h-3 w-3 fill-current text-enterprise-indigo" aria-hidden="true" />
                  {t('landing.hero.watchDemo')}
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid divide-y divide-enterprise-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="flex flex-col justify-between bg-enterprise-bg p-4 sm:p-5 lg:col-span-8">
              <div className="overflow-hidden border border-enterprise-border bg-enterprise-surface">
                <img
                  key={previewSrc}
                  src={previewSrc}
                  alt={String(t(`landing.mechanism.preview.${currentView.altKey}`))}
                  loading="lazy"
                  decoding="async"
                  className="motion-fade block h-auto w-full"
                />
              </div>
              <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-sans text-xs leading-5 text-enterprise-muted">
                  {t(`landing.mechanism.preview.${currentView.captionKey}`)}
                </p>
                <span className="font-mono text-xs text-enterprise-subtle">
                  {t('landing.mechanism.preview.label')}
                </span>
              </div>
            </div>

            <div className="flex min-w-0 flex-col justify-between bg-enterprise-surface p-5 lg:col-span-4">
              <div>
                <div className="flex items-center justify-between gap-2 pb-3.5">
                  <span className="font-mono text-xs font-medium text-enterprise-indigo">
                    {t('landing.mechanism.benchmark.badge')}
                  </span>

                  <div
                    role="tablist"
                    aria-label={String(t('landing.mechanism.benchmark.tabLabel'))}
                    className="inline-flex border border-enterprise-border bg-enterprise-bg p-0.5"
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
                          className={`px-2 py-0.5 font-mono text-xs tabular-nums transition-colors duration-fast focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-enterprise-indigo ${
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
                  className="motion-fade border-t border-enterprise-border pt-4"
                >
                  <h3 className="font-sans text-xs font-medium text-enterprise-subtle">
                    {t('landing.mechanism.benchmark.title')}
                  </h3>
                  <h4 className="mt-1.5 font-serif text-base font-semibold leading-snug text-enterprise-text">
                    {t(`landing.mechanism.benchmark.${currentProof.scenarioKey}`)}
                  </h4>
                  <p className="mt-1 font-mono text-xs leading-5 text-enterprise-muted">
                    {t(`landing.mechanism.benchmark.${currentProof.modelKey}`)}
                  </p>

                  <div className="mt-5 space-y-4">
                    {currentMetricParts.map((part, i) => {
                      const bar = currentBars[i]
                      const delta = bar ? (bar.tuned - bar.base).toFixed(1).replace(/\.0$/, '') : null
                      return (
                        <div key={part}>
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="font-mono text-xs font-medium tabular-nums text-enterprise-text">
                              {part}
                            </p>
                            {delta ? (
                              <span className="font-mono text-xs font-semibold tabular-nums text-enterprise-indigo">
                                +{delta}%
                              </span>
                            ) : null}
                          </div>
                          {bar ? (
                            <div className="mt-1.5 grid grid-cols-1 gap-1">
                              <div className="h-1 w-full bg-enterprise-raised">
                                <div
                                  className="h-full bg-enterprise-dim transition-all duration-base motion-reduce:transition-none"
                                  style={{ width: `${bar.base}%` }}
                                />
                              </div>
                              <div className="h-1.5 w-full bg-enterprise-raised">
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
                  </div>

                  <p className="mt-5 border-t border-enterprise-border pt-3.5 font-sans text-xs leading-5 text-enterprise-muted">
                    {currentDeliverables.join(' · ')}
                  </p>
                </div>
              </div>

              <p className="mt-5 border-t border-enterprise-border pt-3 text-xs leading-5 text-enterprise-subtle">
                {t('landing.mechanism.benchmark.note')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
