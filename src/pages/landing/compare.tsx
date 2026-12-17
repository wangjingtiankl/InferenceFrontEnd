import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import { COMPARE_ASSUMPTION_DEFAULTS, estimateMigration, monthlyComparison, type CalculatorInput } from '@/lib/tcoCalculator'
import { CompareBand, type BandRow } from './band'
import { SectionHeader } from './chrome'
import { sectionIndex } from './content'
import { CALC_ENTRY_STATE, landingFrame, landingSection, onCalcEntryClick, secondaryBtn, segmentedBtn, segmentedBtnActive, segmentedTrack } from './shared'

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
    opsFte: 0.2,
  },
  {
    labelKey: 'presetMedium',
    input: {
      stack: 'cloud-self',
      workload: { modelSizeB: 13, contextTokens: 8192, peakConcurrency: 8 },
      selfHost: { machineMonthlyCny: COMPARE_ASSUMPTION_DEFAULTS.machineMonthlyCny },
      tier: 'month',
    },
    opsFte: COMPARE_ASSUMPTION_DEFAULTS.opsFte,
  },
  {
    labelKey: 'presetLarge',
    input: {
      stack: 'own-server',
      workload: { modelSizeB: 30, contextTokens: 8192, peakConcurrency: 8 },
      selfHost: { machineMonthlyCny: 6_500 },
      tier: 'month',
    },
    opsFte: 0.4,
  },
]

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
  const hook = monthlyComparison(activePreset.input, { opsFte: activePreset.opsFte })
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
  const startupCny = hook.selfHost.lines.find((line) => line.key === 'coldStart')?.cny ?? 0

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
          <div className="mt-10 border-t border-enterprise-border pt-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <p className="font-sans text-xs font-medium text-enterprise-subtle">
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
                      className={`${selected ? segmentedBtnActive : segmentedBtn} h-8 px-3`}
                    >
                      {t(`landing.compare.calcHook.${preset.labelKey}`)}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="grid gap-8 sm:grid-cols-3 lg:gap-12">
                <div>
                  <p
                    key={`ratio-${presetIndex}`}
                    className="motion-fade font-mono text-3xl font-semibold tabular-nums text-enterprise-indigo sm:text-4xl"
                  >
                    {hook.ratio != null ? `${hook.ratio.toFixed(1)}×` : '—'}
                  </p>
                  <p className="mt-2 max-w-[24ch] text-xs leading-5 text-enterprise-muted sm:text-sm">
                    {t(hook.ratio != null ? 'landing.compare.calcHook.ratioCaption' : 'landing.compare.calcHook.noSavings')}
                  </p>
                </div>
                <div>
                  <p
                    key={`ops-${presetIndex}`}
                    className="motion-fade font-mono text-3xl font-semibold tabular-nums text-enterprise-text sm:text-4xl"
                  >
                    {opsSharePct != null ? `${opsSharePct}%` : '—'}
                  </p>
                  <p className="mt-2 max-w-[24ch] text-xs leading-5 text-enterprise-muted sm:text-sm">
                    {t('landing.compare.calcHook.opsCaption')}
                  </p>
                </div>
                <div>
                  <p
                    key={`mig-${presetIndex}`}
                    className="motion-fade font-mono text-3xl font-semibold tabular-nums text-enterprise-text sm:text-4xl"
                  >
                    {`${days(migration.minDays)}–${days(migration.maxDays)}`}
                    <span className="ml-1 text-sm font-normal text-enterprise-muted">{t('calculator.manDay')}</span>
                  </p>
                  <p className="mt-2 max-w-[24ch] text-xs leading-5 text-enterprise-muted sm:text-sm">
                    {t('landing.compare.calcHook.migrationCaption')}
                  </p>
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

            <div className="mt-6 space-y-2 font-sans text-xs leading-5 text-enterprise-subtle">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                <p>
                  {t('landing.compare.calcHook.example')}{' '}
                  <span className="font-mono tabular-nums text-enterprise-muted">{hookRow.cap}</span>
                  {' → '}
                  <span className="font-mono font-medium tabular-nums text-enterprise-text">{hookRow.price}</span>
                  {selfTotalCny != null ? (
                    <span className="ml-2 font-mono tabular-nums">
                      ({t('landing.compare.colSelf')}: {yuan(selfTotalCny)} / {t('calculator.tier.month')})
                    </span>
                  ) : null}
                  {' · '}
                  {t('landing.compare.calcHook.scope')}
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
      </div>
    </section>
  )
}
