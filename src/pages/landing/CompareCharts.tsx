import { useTranslation } from 'react-i18next'
import { CheckCircle2 } from 'lucide-react'
import { formatCnyWhole } from '@/lib/format'

const SELF_STEP_KEYS = [
  'landing.compare.timeline.selfStep1',
  'landing.compare.timeline.selfStep2',
  'landing.compare.timeline.selfStep3',
  'landing.compare.timeline.selfStep4',
  'landing.compare.timeline.selfStep5',
] as const

export function DeliveryTimelineChart({ kind }: { kind: 'self' | 'ours' }) {
  const { t } = useTranslation()
  const spanLabel = String(
    t(kind === 'self' ? 'landing.compare.timeline.selfSpan' : 'landing.compare.timeline.oursSpan'),
  )
  const noteLabel = String(
    t(kind === 'self' ? 'landing.compare.timeline.selfNote' : 'landing.compare.timeline.oursNote'),
  )

  return (
    <div
      role="img"
      aria-label={`${String(t('landing.compare.timeline.aria'))}: ${spanLabel}`}
      className="mt-4"
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span
          className={`font-mono text-xs font-semibold tabular-nums ${
            kind === 'ours' ? 'text-enterprise-indigo' : 'text-enterprise-muted'
          }`}
        >
          {spanLabel}
        </span>
        <span
          className={`truncate font-sans text-xs ${
            kind === 'ours' ? 'font-medium text-enterprise-success' : 'text-enterprise-subtle'
          }`}
        >
          {noteLabel}
        </span>
      </div>

      <div
        className={`ldg-stage border p-3 ${
          kind === 'ours' ? 'border-enterprise-indigo/35' : 'border-enterprise-border'
        }`}
      >
        {kind === 'self' ? (
          <div className="relative z-10 space-y-2.5" aria-hidden="true">
            <div className="grid grid-cols-5 gap-1">
              {SELF_STEP_KEYS.map((key, idx) => (
                <div
                  key={key}
                  className="flex min-w-0 items-center justify-center gap-1 border border-enterprise-border-strong/70 bg-enterprise-surface px-1 py-1.5 text-center"
                >
                  <span className="hidden font-mono text-[10px] tabular-nums text-enterprise-subtle sm:inline">
                    {idx + 1}
                  </span>
                  <span className="truncate font-sans text-[11px] font-medium text-enterprise-muted">
                    {t(key)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px] text-enterprise-subtle">
              <span className="shrink-0">{t('landing.compare.timeline.selfStart')}</span>
              <span className="h-px flex-1 border-t border-dashed border-enterprise-border-strong" />
              <span className="inline-flex shrink-0 items-center gap-1 text-enterprise-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-enterprise-danger/70" />
                {t('landing.compare.timeline.selfEnd')}
              </span>
            </div>
          </div>
        ) : (
          <div className="relative z-10 space-y-2.5" aria-hidden="true">
            <div className="flex items-stretch gap-1.5">
              <div className="ldg-bar-indigo ldg-bar-sheen relative flex w-[30%] min-w-[78px] shrink-0 items-center justify-center gap-1.5 px-2 py-1.5">
                <span className="truncate font-sans text-[11px] font-semibold text-enterprise-on-accent">
                  {t('landing.compare.timeline.oursStep')}
                </span>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-on-accent" />
              </div>
              <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 border border-dashed border-enterprise-success/45 bg-enterprise-success/10 px-2 py-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-enterprise-success" />
                <span className="truncate font-sans text-[11px] font-medium text-enterprise-success">
                  {t('landing.compare.timeline.oursRunway')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px]">
              <span className="shrink-0 text-enterprise-subtle">{t('landing.compare.timeline.oursStart')}</span>
              <span className="shrink-0 font-semibold text-enterprise-indigo">
                {t('landing.compare.timeline.oursReady')}
              </span>
              <span className="h-px flex-1 border-t border-dashed border-enterprise-success/40" />
              <span className="shrink-0 text-enterprise-success">{t('landing.compare.timeline.oursEnd')}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function TcoBreakdownChart({
  machineCny,
  opsTotalCny,
  selfTotalCny,
  togenceCny,
  locale,
}: {
  machineCny: number
  opsTotalCny: number
  selfTotalCny: number
  togenceCny: number
  locale: 'zh' | 'en'
}) {
  const { t } = useTranslation()
  const maxTotal = Math.max(selfTotalCny, togenceCny, 1)
  const selfBarPct = Math.max(8, Math.min(100, (selfTotalCny / maxTotal) * 100))
  const machineShare = Math.max(8, Math.min(92, (machineCny / Math.max(1, selfTotalCny)) * 100))
  const togencePct = Math.max(6, Math.min(100, (togenceCny / maxTotal) * 100))
  const opsShare = Math.round((opsTotalCny / Math.max(1, selfTotalCny)) * 100)
  const savings = selfTotalCny - togenceCny
  const savePct = savings > 0 ? Math.round((savings / Math.max(1, selfTotalCny)) * 100) : 0
  const savingsGapPct = savings > 0 ? Math.max(0, selfBarPct - togencePct) : 0
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })

  return (
    <div
      role="img"
      aria-label={String(t('landing.compare.chart.aria'))}
      className="ldg-stage border border-enterprise-border p-5 sm:p-6"
    >
      <div className="relative z-10 space-y-5">
        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-sans text-xs font-medium text-enterprise-muted">
              {t('landing.compare.colSelf')}
            </span>
            <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-text">
              {yuan(selfTotalCny)}{' '}
              <span className="text-xs font-normal text-enterprise-subtle">{t('landing.compare.chart.perMonth')}</span>
            </span>
          </div>
          <div className="h-9 w-full bg-enterprise-bg/70 p-0.5 ring-1 ring-inset ring-enterprise-border">
            <div
              style={{ width: `${selfBarPct.toFixed(2)}%` }}
              className="flex h-full gap-0.5 transition-[width] duration-base ease-out motion-reduce:transition-none"
            >
              <div
                style={{ width: `${machineShare.toFixed(2)}%` }}
                title={`${String(t('landing.compare.chart.machine'))}: ${yuan(machineCny)}`}
                className="ldg-bar-hw flex h-full shrink-0 items-center justify-center overflow-hidden px-1.5 transition-[width] duration-base ease-out motion-reduce:transition-none"
              >
                {machineShare >= 22 ? (
                  <span className="truncate font-mono text-[11px] font-medium tabular-nums text-enterprise-text">
                    {`${String(t('landing.compare.chart.machineShort'))} ${yuan(machineCny)}`}
                  </span>
                ) : machineShare >= 14 ? (
                  <span className="truncate font-sans text-[11px] font-medium text-enterprise-text">
                    {t('landing.compare.chart.machineShort')}
                  </span>
                ) : null}
              </div>
              <div
                title={`${String(t('landing.compare.chart.opsAll'))}: ${yuan(opsTotalCny)} (${opsShare}%)`}
                className="ldg-bar-hatch flex h-full min-w-0 flex-1 items-center justify-center overflow-hidden px-2"
              >
                {opsShare >= 30 ? (
                  <span className="truncate bg-enterprise-bg/90 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-enterprise-text">
                    {`${String(t('landing.compare.chart.opsAll'))} ${yuan(opsTotalCny)} (${opsShare}%)`}
                  </span>
                ) : opsShare >= 16 ? (
                  <span className="truncate bg-enterprise-bg/90 px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-enterprise-text">
                    {`${opsShare}%`}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-sans text-xs font-semibold text-enterprise-indigo">
              {t('landing.compare.colTogence')}
            </span>
            <div className="flex items-center gap-2.5">
              {savings > 0 ? (
                <span className="border border-enterprise-success/35 bg-enterprise-success/10 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-enterprise-success">
                  {t('landing.compare.chart.monthlySave', { amount: yuan(savings) })}
                </span>
              ) : null}
              <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-indigo">
                {yuan(togenceCny)}{' '}
                <span className="text-xs font-normal text-enterprise-subtle">{t('landing.compare.chart.perMonth')}</span>
              </span>
            </div>
          </div>
          <div className="h-9 w-full bg-enterprise-bg/70 p-0.5 ring-1 ring-inset ring-enterprise-border">
            <div className="flex h-full w-full items-stretch gap-1">
              <div
                style={{ width: `${togencePct.toFixed(2)}%` }}
                className="ldg-bar-indigo ldg-bar-sheen relative flex h-full shrink-0 items-center justify-center overflow-hidden px-2 transition-[width] duration-base ease-out motion-reduce:transition-none"
              >
                {togencePct >= 18 ? (
                  <span className="relative z-10 truncate font-sans text-[11px] font-semibold text-enterprise-on-accent">
                    {t('landing.compare.chart.allIn')}
                  </span>
                ) : null}
              </div>
              {savingsGapPct > 0 ? (
                <div
                  style={{ width: `${savingsGapPct.toFixed(2)}%` }}
                  className="flex h-full min-w-0 items-center justify-center overflow-hidden border border-dashed border-enterprise-success/45 bg-enterprise-success/10 px-2 transition-[width] duration-base ease-out motion-reduce:transition-none"
                >
                  {savingsGapPct >= 24 ? (
                    <span className="truncate font-mono text-[11px] font-semibold tabular-nums text-enterprise-success">
                      {t('landing.compare.chart.saveGap', { amount: yuan(savings), pct: savePct })}
                    </span>
                  ) : savingsGapPct >= 12 ? (
                    <span className="truncate font-mono text-[11px] font-semibold tabular-nums text-enterprise-success">
                      {`-${savePct}%`}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-1.5 border-t border-enterprise-border pt-3.5 font-sans text-xs text-enterprise-subtle">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="ldg-bar-hw inline-block h-2.5 w-2.5" />
            {t('landing.compare.chart.machine')}
            <span className="font-mono tabular-nums text-enterprise-muted">{yuan(machineCny)}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="ldg-bar-hatch inline-block h-2.5 w-2.5" />
            {t('landing.compare.chart.opsAll')}
            <span className="font-mono tabular-nums text-enterprise-muted">{yuan(opsTotalCny)}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="ldg-bar-indigo inline-block h-2.5 w-2.5" />
            {t('landing.compare.chart.allIn')}
            <span className="font-mono tabular-nums text-enterprise-indigo">{yuan(togenceCny)}</span>
          </span>
        </div>
      </div>
    </div>
  )
}
