import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'

export type BandCell = { kind: 'good' | 'bad';  labelKey: string;  textKey: string }
export type BandRow = {  labelKey: string;  bandTagKey?: string; cells: BandCell[] }

export function CompareBand({ rows, oursIndex }: { rows: ReadonlyArray<BandRow>; oursIndex: number }) {
  const { t } = useTranslation()
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 px-4 sm:px-6">
      {rows.map((row) => (
        <div key={row.labelKey} className="min-w-0 border border-enterprise-border bg-enterprise-surface shadow-hairline transition-colors duration-fast hover:border-enterprise-border-strong hover:bg-enterprise-raised">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-enterprise-border bg-enterprise-surface-raised px-5 py-4 sm:px-6">
            <p className="text-base font-medium leading-6 text-enterprise-text sm:text-lg">{t(row.labelKey)}</p>
            {row.bandTagKey ? (
              <span className="border border-enterprise-border px-2 py-0.5 font-sans text-eyebrow text-enterprise-subtle">
                {t(row.bandTagKey)}
              </span>
            ) : null}
          </div>
          <div>
            {row.cells.map((cell, i) => {
              const isOurs = i === oursIndex
              return (
                <div
                  key={cell.textKey}
                  className={`grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 gap-y-1 px-5 py-3.5 sm:grid-cols-[1.25rem_7rem_minmax(0,1fr)] sm:gap-x-4 sm:px-6 ${
                    i === 0 ? '' : 'border-t border-enterprise-border'
                  } ${isOurs ? 'bg-enterprise-indigo/10' : ''}`}
                >
                  <span className="row-span-2 sm:row-span-1">
                    {cell.kind === 'good' ? (
                      <Check className="h-4 w-4 text-enterprise-success" aria-label="✓" />
                    ) : (
                      <X className="h-4 w-4 text-enterprise-danger" aria-label="✕" />
                    )}
                  </span>
                  <span className={`font-sans text-sm leading-6 ${isOurs ? 'font-medium text-enterprise-text' : 'text-enterprise-subtle'}`}>
                    {t(cell.labelKey)}
                  </span>
                  <span className={`col-start-2 text-sm leading-6 sm:col-start-3 ${isOurs ? 'text-enterprise-text' : 'text-enterprise-muted'}`}>
                    {t(cell.textKey)}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
