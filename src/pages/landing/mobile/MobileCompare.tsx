import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Gauge, Lock, ShieldCheck } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import { COMPARE_ASSUMPTION_DEFAULTS, estimateMigration, monthlyComparison, type CalculatorInput } from '@/lib/tcoCalculator'
import { prefersReducedMotion } from '@/lib/motion'
import { sectionIndex } from '../content'
import { EASE_EDITORIAL, RollingNumber, SPRING_FLUID, SPRING_SNAPPY } from '../fx/primitives'
import { CALC_ENTRY_STATE, type CalculatorEntryState, onCalcEntryClick } from '../shared'
import { MobileSectionHead, mobileFrame } from './MobilePrimitives'

const COMPARE_PRESETS: ReadonlyArray<{
  labelKey: 'presetSmall' | 'presetMedium' | 'presetLarge'
  input: CalculatorInput
  opsFte: number
}> = [
  {
    labelKey: 'presetSmall',
    input: {
      stack: 'cloud-self',
      workload: { modelSizeB: 7, contextTokens: 8192, peakConcurrency: 4 },
      selfHost: { machineMonthlyCny: 2_200 },
      tier: 'month',
    },
    opsFte: 0.15,
  },
  {
    labelKey: 'presetMedium',
    input: {
      stack: 'cloud-self',
      workload: { modelSizeB: 13, contextTokens: 8192, peakConcurrency: 8 },
      selfHost: { machineMonthlyCny: 3_500 },
      tier: 'month',
    },
    opsFte: COMPARE_ASSUMPTION_DEFAULTS.opsFte,
  },
  {
    labelKey: 'presetLarge',
    input: {
      stack: 'own-server',
      workload: { modelSizeB: 30, contextTokens: 8192, peakConcurrency: 8 },
      selfHost: { machineMonthlyCny: 7_000 },
      tier: 'month',
    },
    opsFte: 0.4,
  },
]

const SELF_STEP_KEYS = [
  'landing.compare.timeline.selfStep1',
  'landing.compare.timeline.selfStep2',
  'landing.compare.timeline.selfStep3',
  'landing.compare.timeline.selfStep4',
  'landing.compare.timeline.selfStep5',
] as const

const PUBLIC_API_REASONS = [
  { key: 'p1', icon: ShieldCheck },
  { key: 'p2', icon: Lock },
  { key: 'p3', icon: Gauge },
] as const

export function MobileCompare() {
  const { t, i18n } = useTranslation()
  const reduced = prefersReducedMotion()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const [presetIndex, setPresetIndex] = useState(1)
  const [showBreakdown, setShowBreakdown] = useState(false)
  const activePreset = COMPARE_PRESETS[presetIndex] ?? COMPARE_PRESETS[1]!
  const yuan = (cny: number) => formatCnyWhole(Math.round(cny), { locale })
  const hook = monthlyComparison(activePreset.input, {
    opsFte: activePreset.opsFte,
    driverMaintenanceManDays: 0,
    incidentManDays: 0,
  })
  const migration = estimateMigration(activePreset.input.stack)
  const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
  const selfTotal = hook.selfHost.cashTotalCny ?? 0
  const machineCny = hook.selfHost.machineMonthlyCny ?? 0
  const startupCny = hook.selfHost.lines.find((line) => line.key === 'coldStart')?.cny ?? 0
  const opsTotalCny = hook.selfHost.opsCny + startupCny
  const togenceCny = hook.tierCents != null ? Math.round(hook.tierCents / 100) : null
  const maxTotal = Math.max(selfTotal, togenceCny ?? 0, 1)
  const selfPct = Math.max(10, Math.min(100, (selfTotal / maxTotal) * 100))
  const machineShare = Math.max(8, Math.min(92, (machineCny / Math.max(1, selfTotal)) * 100))
  const togencePct = togenceCny != null ? Math.max(8, Math.min(100, (togenceCny / maxTotal) * 100)) : 0
  const savings = togenceCny != null ? selfTotal - togenceCny : 0
  const savePct = savings > 0 ? Math.round((savings / Math.max(1, selfTotal)) * 100) : 0
  const opsSharePct = hook.selfHost.opsSharePct
  const capLine = `${activePreset.input.workload.modelSizeB}B · ${activePreset.input.workload.contextTokens / 1024}K · ${activePreset.input.workload.peakConcurrency} ${t('calculator.streamsUnit')} · ${t('calculator.tier.month')}`

  return (
    <section
      id="compare"
      aria-labelledby="compare-title"
      className="scroll-mt-14 border-b border-enterprise-border bg-enterprise-bg py-16"
    >
      <div className={mobileFrame}>
        <MobileSectionHead
          index={sectionIndex('compare')}
          eyebrow={String(t('landing.compare.eyebrow'))}
          title={String(t('landing.compare.title'))}
          titleId="compare-title"
        />

        <div className="mt-10 space-y-6 border-y border-enterprise-border py-7">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-sans text-xs font-medium text-enterprise-subtle">
                {t('landing.compare.colSelf')}
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-muted">
                {t('landing.compare.timeline.selfSpan')}
              </span>
            </div>
            <div aria-hidden="true" className="mt-3 grid grid-cols-5 gap-1">
              {SELF_STEP_KEYS.map((key, idx) => (
                <div
                  key={key}
                  className={`flex h-6 items-center justify-center border border-dashed font-mono text-[10px] tabular-nums ${
                    idx === SELF_STEP_KEYS.length - 1
                      ? 'ldg-bar-hatch border-enterprise-border-strong text-enterprise-text'
                      : 'border-enterprise-border-strong bg-enterprise-surface/75 text-enterprise-subtle'
                  }`}
                >
                  {`0${idx + 1}`}
                </div>
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 font-sans text-xs leading-5 text-enterprise-muted">
              {SELF_STEP_KEYS.map((key, idx) => (
                <Fragment key={key}>
                  <span>{t(key)}</span>
                  {idx < SELF_STEP_KEYS.length - 1 ? (
                    <span aria-hidden="true" className="font-mono text-[10px] text-enterprise-dim">→</span>
                  ) : null}
                </Fragment>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-sans text-xs font-semibold text-enterprise-indigo">
                <span aria-hidden="true" className="h-1.5 w-1.5 bg-enterprise-success ldg-breathe" />
                <span>{t('landing.compare.colTogence')}</span>
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-indigo">
                {t('landing.compare.timeline.oursSpan')}
              </span>
            </div>
            <div className="mt-3 flex h-8 w-full items-stretch gap-1">
              <motion.div
                initial={reduced ? false : { scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.55, ease: EASE_EDITORIAL }}
                style={{ transformOrigin: 'left' }}
                className="ldg-bar-indigo ldg-bar-sheen relative flex w-[34%] items-center justify-center px-2 font-mono text-xs font-semibold text-enterprise-on-accent"
              >
                <span className="truncate">{t('landing.compare.timeline.oursStep')}</span>
              </motion.div>
              <div className="flex min-w-0 flex-1 items-center border-b border-t border-dashed border-enterprise-success/45 bg-enterprise-success/[0.06] px-2.5 font-sans text-xs font-medium text-enterprise-success">
                <span className="truncate">{t('landing.compare.timeline.oursRunway')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {togenceCny != null ? (
        <div className="mx-auto mt-10 w-full max-w-[680px]">
          <div className="ldg-m-slab-hot px-4 py-8 sm:border-x sm:border-enterprise-border sm:px-6">
            <p className="font-mono text-xs text-enterprise-subtle">
              {t('landing.compare.calcHook.caption')}
            </p>

            <div
              role="group"
              aria-label={String(t('landing.compare.calcHook.presetsLabel'))}
              className="mt-4 grid grid-cols-3 gap-1 border-b border-enterprise-border"
            >
              {COMPARE_PRESETS.map((preset, idx) => {
                const selected = idx === presetIndex
                return (
                  <button
                    key={preset.labelKey}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPresetIndex(idx)}
                    className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 pb-2.5 pt-1 transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${
                      selected ? 'text-enterprise-text' : 'text-enterprise-subtle'
                    }`}
                  >
                    <span className={`font-sans text-xs ${selected ? 'font-semibold' : 'font-medium'}`}>
                      {t(`landing.compare.calcHook.${preset.labelKey}`)}
                    </span>
                    <span className={`font-mono text-[10px] tabular-nums ${selected ? 'text-enterprise-indigo' : 'text-enterprise-dim'}`}>
                      {`${preset.input.workload.modelSizeB}B`}
                    </span>
                    {selected ? (
                      <motion.span
                        layoutId="mobile-compare-preset"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-x-2 bottom-[-1px] h-[2px] bg-enterprise-indigo"
                      />
                    ) : null}
                  </button>
                )
              })}
            </div>

            <div className="mt-7 flex items-end justify-between gap-4">
              <div>
                <div className="flex items-baseline gap-2.5">
                  <div className="ldg-m-display-num font-mono font-semibold tabular-nums text-enterprise-indigo">
                    {hook.ratio != null ? (
                      <RollingNumber value={hook.ratio} format={(n) => `${n.toFixed(1)}×`} />
                    ) : '—'}
                  </div>
                  {savePct > 0 ? (
                    <span className="border border-enterprise-success/40 bg-enterprise-success/10 px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-enterprise-success">
                      {`-${savePct}%`}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 font-sans text-xs text-enterprise-muted">
                  {t('landing.compare.calcHook.ratioShort')}
                </p>
              </div>
              <div className="space-y-3 text-right font-mono tabular-nums">
                <div>
                  <div className="text-xl font-semibold text-enterprise-text">
                    {opsSharePct != null ? (
                      <RollingNumber value={opsSharePct} format={(n) => `${Math.round(n)}%`} />
                    ) : '—'}
                  </div>
                  <div className="font-sans text-xs text-enterprise-subtle">
                    {t('landing.compare.calcHook.opsShort')}
                  </div>
                </div>
                <div>
                  <div className="text-xl font-semibold text-enterprise-text">
                    {`${days(migration.minDays)}–${days(migration.maxDays)}`}
                    <span className="ml-0.5 font-sans text-xs font-normal text-enterprise-muted">
                      {t('calculator.manDay')}
                    </span>
                  </div>
                  <div className="font-sans text-xs text-enterprise-subtle">
                    {t('landing.compare.calcHook.migShort')}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 space-y-5">
              <div>
                <div className="mb-2 flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-sans text-enterprise-muted">{t('landing.compare.colSelf')}</span>
                  <span className="font-mono font-semibold tabular-nums text-enterprise-text">
                    <RollingNumber value={selfTotal} format={yuan} />
                    {` ${t('landing.compare.chart.perMonth')}`}
                  </span>
                </div>
                <div className="ldg-m-ruler h-5 w-full border border-enterprise-border/80 bg-enterprise-bg/85 p-0.5">
                  <motion.div
                    initial={false}
                    animate={{ width: `${selfPct.toFixed(1)}%` }}
                    transition={SPRING_FLUID}
                    className="flex h-full gap-0.5"
                  >
                    <motion.div
                      initial={false}
                      animate={{ width: `${machineShare.toFixed(1)}%` }}
                      transition={SPRING_FLUID}
                      className="ldg-bar-hw h-full shrink-0"
                    />
                    <div className="ldg-bar-hatch h-full min-w-0 flex-1" />
                  </motion.div>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-sans font-semibold text-enterprise-indigo">{t('landing.compare.colTogence')}</span>
                  <span className="font-mono font-semibold tabular-nums text-enterprise-indigo">
                    <RollingNumber value={togenceCny} format={yuan} />
                    {` ${t('landing.compare.chart.perMonth')}`}
                  </span>
                </div>
                <div className="ldg-m-ruler h-5 w-full border border-enterprise-border/80 bg-enterprise-bg/85 p-0.5">
                  <div className="flex h-full w-full gap-1">
                    <motion.div
                      initial={false}
                      animate={{ width: `${togencePct.toFixed(1)}%` }}
                      transition={SPRING_FLUID}
                      className="ldg-bar-indigo ldg-bar-sheen relative h-full shrink-0"
                    />
                    {savings > 0 ? (
                      <div className="h-full min-w-0 flex-1 border border-dashed border-enterprise-success/45 bg-enterprise-success/10" />
                    ) : null}
                  </div>
                </div>
                {savings > 0 ? (
                  <p className="mt-2 font-mono text-xs font-semibold tabular-nums text-enterprise-success">
                    {t('landing.compare.chart.saveGap', { amount: yuan(savings), pct: savePct })}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 font-sans text-[11px] text-enterprise-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="ldg-bar-hw inline-block h-2.5 w-2.5" />
                  <span>{t('landing.compare.chart.machine')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="ldg-bar-hatch inline-block h-2.5 w-2.5" />
                  <span>{t('landing.compare.chart.opsAll')}</span>
                </span>
                {savings > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-enterprise-success">
                    <span aria-hidden="true" className="inline-block h-2.5 w-2.5 border border-dashed border-enterprise-success/65 bg-enterprise-success/15" />
                    <span>{t('landing.mobile.legendSavings')}</span>
                  </span>
                ) : null}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-enterprise-border pt-3 text-xs text-enterprise-subtle">
              <span className="font-mono tabular-nums">{capLine}</span>
              <button
                type="button"
                aria-expanded={showBreakdown}
                aria-controls="mobile-compare-breakdown"
                onClick={() => setShowBreakdown((v) => !v)}
                className="inline-flex min-h-9 items-center gap-1 font-sans text-xs font-medium text-enterprise-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                <span>{t('landing.compare.calcHook.assumptionsTitle')}</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-fast ${showBreakdown ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </div>

            <AnimatePresence initial={false}>
              {showBreakdown && hook.selfHost.machineMonthlyCny != null ? (
                <motion.p
                  id="mobile-compare-breakdown"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                  className="mt-2 overflow-hidden border-l-2 border-enterprise-indigo/60 pl-3 font-sans text-xs leading-5 text-enterprise-muted"
                >
                  {t('landing.compare.calcHook.breakdown', {
                    machine: yuan(hook.selfHost.machineMonthlyCny),
                    fte: activePreset.opsFte,
                    ops: yuan(hook.selfHost.opsCny),
                    startup: yuan(startupCny),
                    total: yuan(selfTotal),
                  })}
                  {' · '}
                  {`${String(t('landing.compare.chart.machine'))} ${yuan(machineCny)} / ${String(t('landing.compare.chart.opsAll'))} ${yuan(opsTotalCny)}`}
                </motion.p>
              ) : null}
            </AnimatePresence>
            <div className="mt-4 border-t border-enterprise-border/70 pt-3">
              <PublicLink
                to="/calculator"
                state={{
                  ...CALC_ENTRY_STATE,
                  workload: activePreset.input.workload,
                  tier: activePreset.input.tier,
                } satisfies CalculatorEntryState}
                onClick={onCalcEntryClick('calculator_click_pricing')}
                className="flex min-h-10 w-full items-center justify-between font-sans text-xs font-medium text-enterprise-indigo transition-colors duration-fast hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                <span>{t('landing.compare.calcHook.cta')}</span>
                <span aria-hidden="true" className="font-mono">→</span>
              </PublicLink>
            </div>
          </div>
        </div>
      ) : null}

      <div className={`${mobileFrame} mt-10`}>
        <p className="font-mono text-xs font-medium text-enterprise-indigo">
          {t('landing.compare.vsPublicApi.kicker')}
        </p>
        <div className="mt-4 divide-y divide-enterprise-border border-y border-enterprise-border">
          {PUBLIC_API_REASONS.map(({ key, icon: Icon }) => (
            <div key={key} className="flex items-start gap-3 py-4">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
              <div className="min-w-0">
                <h3 className="font-sans text-sm font-semibold text-enterprise-text">
                  {t(`landing.compare.vsPublicApi.${key}Title`)}
                </h3>
                <p className="mt-1 font-sans text-xs leading-5 text-enterprise-muted">
                  {t(`landing.compare.vsPublicApi.${key}Desc`)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
