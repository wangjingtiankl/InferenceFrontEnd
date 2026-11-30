import { useTranslation } from 'react-i18next'
import { Calculator as CalculatorIcon } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import { estimateMigration, monthlyComparison, type CalculatorInput } from '@/lib/tcoCalculator'
import { CompareBand, type BandRow } from './band'
import { SectionHeader } from './chrome'
import { sectionIndex } from './content'
import { CALC_ENTRY_STATE, eyebrowLabel, onCalcEntryClick, secondaryBtn, sectionShell } from './shared'

const HOOK_EXAMPLE: CalculatorInput = {
  stack: 'cloud-self',
  workload: { modelSizeB: 13, contextTokens: 8192, peakConcurrency: 8 },
  selfHost: { machineMonthlyCny: 3000 },
  tier: 'month',
}

const ROWS: ReadonlyArray<BandRow> = [
  {
    labelKey: 'landing.compare.rowOpsAllIn',
    cells: [
      { kind: 'bad', labelKey: 'landing.compare.colSelf', textKey: 'landing.compare.self.ops' },
      { kind: 'good', labelKey: 'landing.compare.colTogence', textKey: 'landing.compare.ours.ops' },
    ],
  },
]

export function CompareSection() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
  const hook = monthlyComparison(HOOK_EXAMPLE)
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
  return (
    <section id="compare" aria-labelledby="compare-title" className={sectionShell}>
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.compare.eyebrow'))}
          index={sectionIndex('compare')}
          title={String(t('landing.compare.title'))}
          titleId="compare-title"
        />
      </div>
      <div className="mt-16">
        <CompareBand rows={ROWS} oursIndex={1} />
      </div>
      <div className="mx-auto mt-6 max-w-4xl px-4 sm:px-6">
        <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 shadow-hairline sm:p-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
              <CalculatorIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className={eyebrowLabel}>{t('landing.compare.calcHook.caption')}</p>
              {hookRow ? (
                <>
                  <p className="group mt-2 font-mono text-xs leading-5 text-enterprise-muted">
                    {t('landing.compare.calcHook.example')}{' '}
                    <span className="tabular-nums text-enterprise-text">{hookRow.cap}</span>{' '}
                    <span aria-hidden="true" className="landing-chev">→</span>{' '}
                    <span className="tabular-nums text-enterprise-text">{hookRow.price}</span>
                  </p>
                  <div
                    className={`mt-4 grid gap-px border border-enterprise-border bg-enterprise-border ${
                      hook.ratio != null ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                    }`}
                  >
                    {hook.ratio != null ? (
                      <div className="bg-enterprise-bg p-3.5">
                        <p className="font-mono text-xl font-semibold tabular-nums text-enterprise-indigo">
                          {`${hook.ratio.toFixed(1)}×`}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-enterprise-muted">
                          {t('calculator.ratioNote', { x: hook.ratio.toFixed(1) })}
                        </p>
                      </div>
                    ) : null}
                    {opsShare ? (
                      <div className="bg-enterprise-bg p-3.5">
                        <p className="font-mono text-xl font-semibold tabular-nums text-enterprise-text">
                          {`${opsShare.pct}%`}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-enterprise-muted">
                          {t('landing.compare.calcHook.opsShare', { cny: opsShare.cny, pct: opsShare.pct })}
                        </p>
                      </div>
                    ) : null}
                    <div className="bg-enterprise-bg p-3.5">
                      <p className="font-mono text-xl font-semibold tabular-nums text-enterprise-text">
                        {`${days(migration.minDays)}–${days(migration.maxDays)}`}
                        <span className="ml-1 text-xs font-normal text-enterprise-muted">{t('calculator.manDay')}</span>
                      </p>
                      <p className="mt-1 text-xs leading-5 text-enterprise-muted">
                        {t('landing.compare.calcHook.migration', {
                          stack: t(`calculator.stack.${HOOK_EXAMPLE.stack}`),
                          days: `${days(migration.minDays)}–${days(migration.maxDays)}`,
                          unit: t('calculator.manDay'),
                        })}
                      </p>
                    </div>
                  </div>
                </>
              ) : null}
              <p className="mt-3 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.compare.calcHook.scope')}</p>
              <PublicLink
                to="/calculator"
                state={CALC_ENTRY_STATE}
                onClick={onCalcEntryClick('calculator_click_pricing')}
                className={`${secondaryBtn} group mt-4`}
              >
                {t('landing.compare.calcHook.cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </PublicLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
