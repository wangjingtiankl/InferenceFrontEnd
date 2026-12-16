import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'

type BandDetailRow = { labelKey: string; textKey: string }
type BandCell = { kind: 'good' | 'bad'; labelKey: string; textKey: string; details?: ReadonlyArray<BandDetailRow> }
export type BandRow = { labelKey: string; bandTagKey?: string; cells: BandCell[] }

export function CompareBand({ rows, oursIndex }: { rows: ReadonlyArray<BandRow>; oursIndex: number }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-10">
      {rows.map((row) => (
        <div key={row.labelKey} className="grid gap-10 md:grid-cols-2 lg:gap-14">
          {row.cells.map((cell, i) => {
            const isOurs = i === oursIndex
            return (
              <div
                key={cell.textKey}
                className={`min-w-0 border-t-2 pt-6 ${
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
                <p className={`mt-2.5 text-sm leading-7 ${isOurs ? 'text-enterprise-text' : 'text-enterprise-muted'}`}>
                  {t(cell.textKey)}
                </p>
                {cell.details && cell.details.length > 0 ? (
                  <dl className="mt-5 space-y-2.5 border-t border-enterprise-border pt-4">
                    {cell.details.map((detail) => (
                      <div key={detail.labelKey} className="grid grid-cols-[72px_minmax(0,1fr)] gap-3 text-xs leading-5 sm:text-sm sm:leading-6">
                        <dt className="font-mono text-xs leading-6 text-enterprise-subtle">{t(detail.labelKey)}</dt>
                        <dd className={isOurs ? 'text-enterprise-text' : 'text-enterprise-muted'}>{t(detail.textKey)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
