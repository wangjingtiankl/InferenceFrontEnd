import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useHeadReveal } from './chrome'
import { DeliveryTimelineChart } from './CompareCharts'
import { EASE_EDITORIAL, SpotlightFrame } from './fx/primitives'

type BandCell = { kind: 'good' | 'bad'; labelKey: string; textKey: string }
export type BandRow = { labelKey: string; bandTagKey?: string; cells: BandCell[] }

export function CompareBand({ rows, oursIndex }: { rows: ReadonlyArray<BandRow>; oursIndex: number }) {
  const { t } = useTranslation()
  const { ref, inView } = useHeadReveal()
  return (
    <div ref={ref} className="space-y-8">
      {rows.map((row) => (
        <div key={row.labelKey} className="grid gap-6 md:grid-cols-2 lg:gap-8">
          {row.cells.map((cell, i) => {
            const isOurs = i === oursIndex
            return (
              <SpotlightFrame
                key={cell.textKey}
                className={`ldg-brackets relative min-w-0 border bg-enterprise-surface/65 p-5 sm:p-6 ${
                  isOurs ? 'border-enterprise-indigo/35' : 'border-enterprise-border'
                }`}
              >
                <motion.span
                  aria-hidden="true"
                  initial={false}
                  animate={{ scaleX: inView ? 1 : 0 }}
                  transition={{ duration: 0.55, delay: i * 0.1, ease: EASE_EDITORIAL }}
                  style={{ transformOrigin: 'left' }}
                  className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
                    isOurs ? 'bg-enterprise-indigo' : 'bg-enterprise-border-strong'
                  }`}
                />
                <div className="flex items-center gap-2">
                  {cell.kind === 'good' ? (
                    <Check className="h-4 w-4 shrink-0 text-enterprise-success" aria-label="✓" />
                  ) : (
                    <X className="h-4 w-4 shrink-0 text-enterprise-danger" aria-label="✕" />
                  )}
                  <p
                    className={`font-sans text-sm font-semibold leading-6 ${
                      isOurs ? 'text-enterprise-indigo' : 'text-enterprise-subtle'
                    }`}
                  >
                    {t(cell.labelKey)}
                  </p>
                </div>

                <DeliveryTimelineChart kind={isOurs ? 'ours' : 'self'} />

                <p className={`mt-3 text-xs leading-5 sm:text-sm ${isOurs ? 'text-enterprise-text' : 'text-enterprise-muted'}`}>
                  {t(cell.textKey)}
                </p>
              </SpotlightFrame>
            )
          })}
        </div>
      ))}
    </div>
  )
}
