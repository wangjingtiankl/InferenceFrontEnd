import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'
import { DeliveryTimelineChart } from './CompareCharts'

type BandCell = { kind: 'good' | 'bad'; labelKey: string; textKey: string }
export type BandRow = { labelKey: string; bandTagKey?: string; cells: BandCell[] }

export function CompareBand({ rows, oursIndex }: { rows: ReadonlyArray<BandRow>; oursIndex: number }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-8">
      {rows.map((row) => (
        <div key={row.labelKey} className="grid gap-8 md:grid-cols-2 lg:gap-12">
          {row.cells.map((cell, i) => {
            const isOurs = i === oursIndex
            return (
              <div
                key={cell.textKey}
                className={`min-w-0 border-t-2 pt-4 ${
                  isOurs ? 'border-enterprise-indigo' : 'border-enterprise-border'
                }`}
              >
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
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
