import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import { COMPARE_ASSUMPTION_DEFAULTS, estimateMigration, monthlyComparison, type CalculatorInput } from '@/lib/tcoCalculator'
import { CompareBand, type BandRow } from './band'
import { SectionHeader } from './chrome'
import { sectionIndex } from './content'
import { CALC_ENTRY_STATE, onCalcEntryClick, secondaryBtn, sectionInner, sectionShell } from './shared'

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

export function CompareSection() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
  const hook = monthlyComparison(HOOK_EXAMPLE, { opsFte: COMPARE_ASSUMPTION_DEFAULTS.opsFte })
  const opsSharePct = hook.selfHost?.opsSharePct ?? null
  const migration = estimateMigration(HOOK_EXAMPLE.stack)
  const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
  const hookRow =
    hook.tierCents != null
      ? {
          cap: `${HOOK_EXAMPLE.workload.modelSizeB}B · ${HOOK_EXAMPLE.workload.contextTokens / 1024}K · ${HOOK_EXAMPLE.workload.peakConcurrency} ${t('calculator.streamsUnit')} · ${t('calculator.tier.month')}`,
          price: yuan(hook.tierCents / 100),
        }
      : null
  const selfTotalCny = hook.selfHost.cashTotalCny
  const startupCny = hook.selfHost.lines.find((line) => line.key === 'coldStart')?.cny ?? 0

  return (
    <section id="compare" aria-labelledby="compare-title" className={sectionShell}>
      <div className={sectionInner}>
        <SectionHeader
          eyebrow={String(t('landing.compare.eyebrow'))}
          index={sectionIndex('compare')}
          title={String(t('landing.compare.title'))}
          titleId="compare-title"
        />

        <div className="mt-12">
          <CompareBand rows={ROWS} oursIndex={1} />
        </div>

        {hookRow ? (
          <div className="mt-14 border-t border-enterprise-border pt-10">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="grid gap-8 sm:grid-cols-3 lg:gap-12">
                <div>
                  <p className="font-mono text-3xl font-semibold tabular-nums text-enterprise-indigo sm:text-4xl">
                    {hook.ratio != null ? `${hook.ratio.toFixed(1)}×` : '—'}
                  </p>
                  <p className="mt-2 max-w-[24ch] text-xs leading-5 text-enterprise-muted sm:text-sm">
                    {t(hook.ratio != null ? 'landing.compare.calcHook.ratioCaption' : 'landing.compare.calcHook.noSavings')}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-3xl font-semibold tabular-nums text-enterprise-text sm:text-4xl">
                    {opsSharePct != null ? `${opsSharePct}%` : '—'}
                  </p>
                  <p className="mt-2 max-w-[24ch] text-xs leading-5 text-enterprise-muted sm:text-sm">
                    {t('landing.compare.calcHook.opsCaption')}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-3xl font-semibold tabular-nums text-enterprise-text sm:text-4xl">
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

            <div className="mt-6 space-y-1.5 font-sans text-xs leading-5 text-enterprise-subtle">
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
                <p>
                  {t('landing.compare.calcHook.breakdown', {
                    machine: yuan(hook.selfHost.machineMonthlyCny),
                    fte: COMPARE_ASSUMPTION_DEFAULTS.opsFte,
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
