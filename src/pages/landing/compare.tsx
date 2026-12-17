import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Gauge, Lock, ShieldCheck } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import { COMPARE_ASSUMPTION_DEFAULTS, estimateMigration, monthlyComparison, type CalculatorInput } from '@/lib/tcoCalculator'
import { CompareBand, type BandRow } from './band'
import { TcoBreakdownChart } from './CompareCharts'
import { SectionHeader } from './chrome'
import { sectionIndex } from './content'
import { CALC_ENTRY_STATE, landingFrame, landingSection, onCalcEntryClick, secondaryBtn, segmentedBtnSm, segmentedBtnSmActive, segmentedTrack } from './shared'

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

const PUBLIC_API_REASONS = [
  { key: 'p1', icon: ShieldCheck },
  { key: 'p2', icon: Lock },
  { key: 'p3', icon: Gauge },
] as const

const ROWS: ReadonlyArray<BandRow> = [
  {
    labelKey: 'landing.compare.rowOpsAllIn',
    cells: [
      {
        kind: 'bad',
        labelKey: 'landing.compare.colSelf',
        textKey: 'landing.compare.self.ops',
        details: [
          { labelKey: 'landing.compare.self.r1Key', textKey: 'landing.compare.self.r1Val' },
          { labelKey: 'landing.compare.self.r2Key', textKey: 'landing.compare.self.r2Val' },
          { labelKey: 'landing.compare.self.r3Key', textKey: 'landing.compare.self.r3Val' },
        ],
      },
      {
        kind: 'good',
        labelKey: 'landing.compare.colTogence',
        textKey: 'landing.compare.ours.ops',
        details: [
          { labelKey: 'landing.compare.ours.r1Key', textKey: 'landing.compare.ours.r1Val' },
          { labelKey: 'landing.compare.ours.r2Key', textKey: 'landing.compare.ours.r2Val' },
          { labelKey: 'landing.compare.ours.r3Key', textKey: 'landing.compare.ours.r3Val' },
        ],
      },
    ],
  },
]

export function CompareSection() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const [presetIndex, setPresetIndex] = useState(1)
  const [showBreakdown, setShowBreakdown] = useState(false)
  const activePreset = COMPARE_PRESETS[presetIndex] ?? COMPARE_PRESETS[1]!
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
  const hook = monthlyComparison(activePreset.input, {
    opsFte: activePreset.opsFte,
    driverMaintenanceManDays: 0,
    incidentManDays: 0,
  })
  const opsSharePct = hook.selfHost?.opsSharePct ?? null
  const migration = estimateMigration(activePreset.input.stack)
  const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
  const hookRow =
    hook.tierCents != null
      ? {
          cap: `${activePreset.input.workload.modelSizeB}B · ${activePreset.input.workload.contextTokens / 1024}K · ${activePreset.input.workload.peakConcurrency} ${t('calculator.streamsUnit')} · ${t('calculator.tier.month')}`,
          price: yuan(hook.tierCents / 100),
        }
      : null
  const selfTotalCny = hook.selfHost.cashTotalCny
  const machineCny = hook.selfHost.machineMonthlyCny ?? 0
  const startupCny = hook.selfHost.lines.find((line) => line.key === 'coldStart')?.cny ?? 0
  const opsTotalCny = hook.selfHost.opsCny + startupCny
  const togenceCny = hook.tierCents != null ? Math.round(hook.tierCents / 100) : null

  return (
    <section id="compare" aria-labelledby="compare-title" className={landingSection}>
      <div className={landingFrame}>
        <SectionHeader
          eyebrow={String(t('landing.compare.eyebrow'))}
          index={sectionIndex('compare')}
          title={String(t('landing.compare.title'))}
          titleId="compare-title"
        />

        <div className="mt-10">
          <CompareBand rows={ROWS} oursIndex={1} />
        </div>

        {hookRow ? (
          <div className="landing-panel mt-12 border border-enterprise-border bg-enterprise-surface">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-bg px-5 py-3 sm:px-6">
              <p className="font-sans text-sm font-semibold text-enterprise-text">
                {t('landing.compare.calcHook.caption')}
              </p>
              <div
                role="group"
                aria-label={String(t('landing.compare.calcHook.presetsLabel'))}
                className={`${segmentedTrack} flex-wrap`}
              >
                {COMPARE_PRESETS.map((preset, idx) => {
                  const selected = idx === presetIndex
                  return (
                    <button
                      key={preset.labelKey}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPresetIndex(idx)}
                      className={selected ? segmentedBtnSmActive : segmentedBtnSm}
                    >
                      {t(`landing.compare.calcHook.${preset.labelKey}`)}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="px-5 py-6 sm:px-6">
              {selfTotalCny != null && togenceCny != null ? (
                <div className="mb-6">
                  <TcoBreakdownChart
                    machineCny={machineCny}
                    opsTotalCny={opsTotalCny}
                    selfTotalCny={selfTotalCny}
                    togenceCny={togenceCny}
                    locale={locale}
                  />
                </div>
              ) : null}

              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-baseline gap-x-8 gap-y-3">
                  <div className="flex items-baseline gap-2">
                    <span
                      key={`ratio-${presetIndex}`}
                      className="motion-fade font-mono text-2xl font-semibold tabular-nums text-enterprise-indigo sm:text-3xl"
                    >
                      {hook.ratio != null ? `${hook.ratio.toFixed(1)}×` : '—'}
                    </span>
                    <span className="text-xs text-enterprise-muted sm:text-sm">
                      {t('landing.compare.calcHook.ratioShort')}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span
                      key={`ops-${presetIndex}`}
                      className="motion-fade font-mono text-2xl font-semibold tabular-nums text-enterprise-text sm:text-3xl"
                    >
                      {opsSharePct != null ? `${opsSharePct}%` : '—'}
                    </span>
                    <span className="text-xs text-enterprise-muted sm:text-sm">
                      {t('landing.compare.calcHook.opsShort')}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span
                      key={`mig-${presetIndex}`}
                      className="motion-fade font-mono text-2xl font-semibold tabular-nums text-enterprise-text sm:text-3xl"
                    >
                      {`${days(migration.minDays)}–${days(migration.maxDays)}`}
                      <span className="ml-0.5 text-xs font-normal text-enterprise-muted">{t('calculator.manDay')}</span>
                    </span>
                    <span className="text-xs text-enterprise-muted sm:text-sm">
                      {t('landing.compare.calcHook.migShort')}
                    </span>
                  </div>
                </div>

                <PublicLink
                  to="/calculator"
                  state={CALC_ENTRY_STATE}
                  onClick={onCalcEntryClick('calculator_click_pricing')}
                  className={`${secondaryBtn} group shrink-0`}
                >
                  {t('landing.compare.calcHook.cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </PublicLink>
              </div>
            </div>

            <div className="space-y-2 border-t border-enterprise-border bg-enterprise-bg px-5 py-2.5 font-sans text-xs leading-5 text-enterprise-subtle sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                <p className="font-mono tabular-nums text-enterprise-subtle">
                  {hookRow.cap}
                </p>
                {selfTotalCny != null && hook.selfHost.machineMonthlyCny != null ? (
                  <button
                    type="button"
                    aria-expanded={showBreakdown}
                    aria-controls="compare-tco-breakdown"
                    onClick={() => setShowBreakdown((v) => !v)}
                    className="inline-flex shrink-0 items-center gap-1 font-sans text-xs font-medium text-enterprise-muted transition-colors duration-fast hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                  >
                    <span>{t('landing.compare.calcHook.assumptionsTitle')}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-fast motion-reduce:transition-none ${showBreakdown ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                ) : null}
              </div>
              {showBreakdown && selfTotalCny != null && hook.selfHost.machineMonthlyCny != null ? (
                <p id="compare-tco-breakdown" className="motion-fade border-l-2 border-enterprise-border pl-3 text-enterprise-muted">
                  {t('landing.compare.calcHook.breakdown', {
                    machine: yuan(hook.selfHost.machineMonthlyCny),
                    fte: activePreset.opsFte,
                    ops: yuan(hook.selfHost.opsCny),
                    startup: yuan(startupCny),
                    total: yuan(selfTotalCny),
                  })}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="mt-10 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-enterprise-border bg-enterprise-bg px-5 py-3 sm:px-6">
            <span className="font-mono text-xs font-medium text-enterprise-indigo">
              {t('landing.compare.vsPublicApi.kicker')}
            </span>
            <p className="font-sans text-sm font-semibold text-enterprise-text">
              {t('landing.compare.vsPublicApi.title')}
            </p>
          </div>
          <div className="grid divide-y divide-enterprise-border md:grid-cols-3 md:divide-x md:divide-y-0">
            {PUBLIC_API_REASONS.map(({ key, icon: Icon }) => (
              <div key={key} className="p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-enterprise-indigo" aria-hidden="true" />
                  <h3 className="font-sans text-sm font-semibold text-enterprise-text">
                    {t(`landing.compare.vsPublicApi.${key}Title`)}
                  </h3>
                </div>
                <p className="mt-2 text-xs leading-6 text-enterprise-muted sm:text-sm">
                  {t(`landing.compare.vsPublicApi.${key}Desc`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
