import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Calculator as CalculatorIcon } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { Input, Label } from '@/components/ui/input'
import { formatCnyWhole } from '@/lib/format'
import { COMPARE_ASSUMPTION_DEFAULTS, estimateMigration, monthlyComparison, type CalculatorInput } from '@/lib/tcoCalculator'
import { CompareBand, type BandRow } from './band'
import { SectionHeader } from './chrome'
import { sectionIndex } from './content'
import { CALC_ENTRY_STATE, eyebrowLabel, onCalcEntryClick, secondaryBtn, sectionShell, tileIcon } from './shared'

const HOOK_EXAMPLE: CalculatorInput = {
  stack: 'cloud-self',
  workload: { modelSizeB: 13, contextTokens: 8192, peakConcurrency: 8 },
  selfHost: { machineMonthlyCny: COMPARE_ASSUMPTION_DEFAULTS.machineMonthlyCny },
  tier: 'month',
}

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

const PRESETS: ReadonlyArray<{
  key: 'presetSmall' | 'presetMedium' | 'presetLarge'
  machineCost: number
  opsFte: number
}> = [
  { key: 'presetSmall', machineCost: COMPARE_ASSUMPTION_DEFAULTS.machineMonthlyCny, opsFte: COMPARE_ASSUMPTION_DEFAULTS.opsFte },
  { key: 'presetMedium', machineCost: 8000, opsFte: 0.5 },
  { key: 'presetLarge', machineCost: 20000, opsFte: 1 },
]

export function CompareSection() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const [machineCost, setMachineCost] = useState(String(COMPARE_ASSUMPTION_DEFAULTS.machineMonthlyCny))
  const [opsFte, setOpsFte] = useState(String(COMPARE_ASSUMPTION_DEFAULTS.opsFte))
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
  const parsedMachine = Number(machineCost)
  const sliderMachine = Number.isFinite(parsedMachine) && parsedMachine >= 0 ? Math.min(30000, parsedMachine) : 0
  const parsedFte = Number(opsFte)
  const safeFte = Number.isFinite(parsedFte) && parsedFte >= 0 ? parsedFte : COMPARE_ASSUMPTION_DEFAULTS.opsFte
  const sliderFte = Math.min(1.5, safeFte)
  const hook = monthlyComparison(
    {
      ...HOOK_EXAMPLE,
      selfHost: { machineMonthlyCny: machineCost.trim() === '' ? null : Number(machineCost) },
    },
    { opsFte: safeFte },
  )
  const opsShare = hook.selfHost ? { cny: yuan(hook.selfHost.opsCny), pct: hook.selfHost.opsSharePct } : null
  const migration = estimateMigration(HOOK_EXAMPLE.stack)
  const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
  const hookRow =
    hook.tierCents != null
      ? {
          cap: `${HOOK_EXAMPLE.workload.modelSizeB}B · ${HOOK_EXAMPLE.workload.contextTokens / 1024}K · ${HOOK_EXAMPLE.workload.peakConcurrency} ${t('calculator.streamsUnit')} · ${t('calculator.tier.month')}`,
          price: yuan(hook.tierCents / 100),
        }
      : null
  const oursMonthlyCny = hook.tierCents != null ? hook.tierCents / 100 : null
  const selfTotalCny = hook.selfHost.cashTotalCny
  const selfMachineCny = hook.selfHost.machineMonthlyCny ?? 0
  const maxBarCny =
    oursMonthlyCny != null && selfTotalCny != null ? Math.max(oursMonthlyCny, selfTotalCny, 1) : null
  const selfBarPct = maxBarCny != null && selfTotalCny != null ? Math.min(100, (selfTotalCny / maxBarCny) * 100) : 0
  const oursBarPct = maxBarCny != null && oursMonthlyCny != null ? Math.min(100, (oursMonthlyCny / maxBarCny) * 100) : 0
  const machineInsideSelfPct =
    selfTotalCny != null && selfTotalCny > 0 ? Math.min(100, (selfMachineCny / selfTotalCny) * 100) : 0
  const opsInsideSelfPct = Math.max(0, 100 - machineInsideSelfPct)

  return (
    <section id="compare" aria-labelledby="compare-title" className={sectionShell}>
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.compare.eyebrow'))}
          index={sectionIndex('compare')}
          title={String(t('landing.compare.title'))}
          titleId="compare-title"
        />

        <div className="mt-10">
          <CompareBand rows={ROWS} oursIndex={1} />
        </div>

        <div className="mt-6 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-enterprise-border bg-enterprise-bg px-5 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className={tileIcon}>
                <CalculatorIcon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className={eyebrowLabel}>{t('landing.compare.calcHook.caption')}</p>
                {hookRow ? (
                  <p className="group mt-0.5 font-sans text-sm leading-6 text-enterprise-muted">
                    {t('landing.compare.calcHook.example')}{' '}
                    <span className="font-mono text-xs tabular-nums text-enterprise-text sm:text-sm">{hookRow.cap}</span>{' '}
                    <span aria-hidden="true" className="landing-chev text-enterprise-indigo">→</span>{' '}
                    <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-text">{hookRow.price}</span>
                    {selfTotalCny != null ? (
                      <span className="ml-2 font-mono text-xs text-enterprise-subtle">
                        ({t('landing.compare.colSelf')}: {yuan(selfTotalCny)} / {t('calculator.tier.month')})
                      </span>
                    ) : null}
                  </p>
                ) : null}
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

          <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-12 lg:gap-8">
            <div className="min-w-0 lg:col-span-7">
              {hookRow ? (
                <>
                  <div className="grid gap-px border border-enterprise-border bg-enterprise-border sm:grid-cols-3">
                    <div className="bg-enterprise-bg p-4">
                      <p
                        key={hook.ratio != null ? hook.ratio.toFixed(1) : 'none'}
                        className="motion-fade font-mono text-2xl font-semibold tabular-nums text-enterprise-indigo sm:text-3xl"
                      >
                        {hook.ratio != null ? `${hook.ratio.toFixed(1)}×` : '—'}
                      </p>
                      <p className="mt-1.5 text-xs leading-5 text-enterprise-muted sm:text-sm">
                        {t(hook.ratio != null ? 'landing.compare.calcHook.ratioCaption' : 'landing.compare.calcHook.noSavings')}
                      </p>
                    </div>
                    <div className="bg-enterprise-bg p-4">
                      <p
                        key={opsShare?.pct ?? 'none'}
                        className="motion-fade font-mono text-2xl font-semibold tabular-nums text-enterprise-text sm:text-3xl"
                      >
                        {opsShare?.pct != null ? `${opsShare.pct}%` : '—'}
                      </p>
                      <p className="mt-1.5 text-xs leading-5 text-enterprise-muted sm:text-sm">
                        {t('landing.compare.calcHook.opsCaption')}
                      </p>
                    </div>
                    <div className="bg-enterprise-bg p-4">
                      <p className="font-mono text-2xl font-semibold tabular-nums text-enterprise-text sm:text-3xl">
                        {`${days(migration.minDays)}–${days(migration.maxDays)}`}
                        <span className="ml-1 text-xs font-normal text-enterprise-muted">{t('calculator.manDay')}</span>
                      </p>
                      <p className="mt-1.5 text-xs leading-5 text-enterprise-muted sm:text-sm">
                        {t('landing.compare.calcHook.migrationCaption')}
                      </p>
                    </div>
                  </div>

                  {maxBarCny != null && selfTotalCny != null && oursMonthlyCny != null ? (
                    <div className="mt-5 border border-enterprise-border bg-enterprise-bg p-4 sm:p-5">
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-baseline justify-between gap-2 text-xs sm:text-sm">
                            <span className="font-sans font-medium text-enterprise-muted">{t('landing.compare.colSelf')}</span>
                            <span className="font-mono tabular-nums text-enterprise-muted">
                              {yuan(selfTotalCny)} / {t('calculator.tier.month')}
                            </span>
                          </div>
                          <div className="mt-2 h-2.5 w-full bg-enterprise-surface">
                            <div
                              className="flex h-full overflow-hidden transition-all duration-base motion-reduce:transition-none"
                              style={{ width: `${selfBarPct.toFixed(1)}%` }}
                            >
                              <div
                                className="h-full bg-enterprise-dim transition-all duration-base motion-reduce:transition-none"
                                style={{ width: `${machineInsideSelfPct.toFixed(1)}%` }}
                              />
                              <div
                                className="h-full bg-enterprise-danger/70 transition-all duration-base motion-reduce:transition-none"
                                style={{ width: `${opsInsideSelfPct.toFixed(1)}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-baseline justify-between gap-2 text-xs sm:text-sm">
                            <span className="font-sans font-semibold text-enterprise-text">{t('landing.compare.colTogence')}</span>
                            <span className="font-mono font-semibold tabular-nums text-enterprise-indigo">
                              {yuan(oursMonthlyCny)} / {t('calculator.tier.month')}
                            </span>
                          </div>
                          <div className="mt-2 h-2.5 w-full bg-enterprise-surface">
                            <div
                              className="h-full bg-enterprise-indigo transition-all duration-base motion-reduce:transition-none"
                              style={{ width: `${oursBarPct.toFixed(1)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-enterprise-border pt-3 font-sans text-xs text-enterprise-subtle">
                        <span className="inline-flex items-center gap-1.5">
                          <span aria-hidden="true" className="h-2 w-2 bg-enterprise-dim" />
                          {t('calculator.sh.machine')}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span aria-hidden="true" className="h-2 w-2 bg-enterprise-danger/70" />
                          {t('calculator.sh.labor')}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span aria-hidden="true" className="h-2 w-2 bg-enterprise-indigo" />
                          {t('landing.compare.colTogence')}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>

            <div className="flex min-w-0 flex-col justify-between border-t border-enterprise-border pt-5 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <div>
                <p className="font-sans text-sm font-semibold text-enterprise-text">
                  {t('landing.compare.calcHook.assumptionsTitle')}
                </p>
                <p className="mt-1 font-sans text-xs leading-5 text-enterprise-subtle">
                  {t('landing.compare.calcHook.assumptionsNote', {
                    fte: COMPARE_ASSUMPTION_DEFAULTS.opsFte,
                    machine: yuan(COMPARE_ASSUMPTION_DEFAULTS.machineMonthlyCny),
                  })}
                </p>
                <div className="mt-4">
                  <p className="font-sans text-xs text-enterprise-subtle">
                    {t('landing.compare.calcHook.presetsLabel')}
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {PRESETS.map((preset) => {
                      const active =
                        Number(machineCost) === preset.machineCost &&
                        Number(opsFte) === preset.opsFte
                      return (
                        <button
                          key={preset.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setMachineCost(String(preset.machineCost))
                            setOpsFte(String(preset.opsFte))
                          }}
                          className={`border px-2 py-1.5 font-sans text-xs font-medium transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ${
                            active
                              ? 'border-enterprise-indigo bg-enterprise-indigo/10 text-enterprise-indigo'
                              : 'border-enterprise-border bg-enterprise-bg text-enterprise-muted hover:border-enterprise-border-strong hover:text-enterprise-text'
                          }`}
                        >
                          {t(`landing.compare.calcHook.${preset.key}`)}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div className="mt-4 space-y-4">
                  <div>
                    <Label htmlFor="compare-machine-cost">{t('landing.compare.calcHook.machineCostLabel')}</Label>
                    <Input
                      id="compare-machine-cost"
                      type="number"
                      min="0"
                      step="100"
                      value={machineCost}
                      onChange={(event) => setMachineCost(event.target.value)}
                      className="mt-1.5 rounded-none"
                    />
                    <input
                      type="range"
                      aria-label={String(t('landing.compare.calcHook.machineCostLabel'))}
                      min={0}
                      max={30000}
                      step={500}
                      value={sliderMachine}
                      onChange={(event) => setMachineCost(event.target.value)}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-enterprise-indigo"
                    />
                  </div>
                  <div>
                    <Label htmlFor="compare-ops-fte">{t('landing.compare.calcHook.opsFteLabel')}</Label>
                    <Input
                      id="compare-ops-fte"
                      type="number"
                      min="0"
                      step="0.05"
                      value={opsFte}
                      onChange={(event) => setOpsFte(event.target.value)}
                      className="mt-1.5 rounded-none"
                    />
                    <input
                      type="range"
                      aria-label={String(t('landing.compare.calcHook.opsFteLabel'))}
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={sliderFte}
                      onChange={(event) => setOpsFte(event.target.value)}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-enterprise-indigo"
                    />
                  </div>
                </div>
              </div>
              <p className="mt-5 border-t border-enterprise-border pt-4 font-sans text-xs leading-6 text-enterprise-subtle sm:text-sm">
                {t('landing.compare.calcHook.scope')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
