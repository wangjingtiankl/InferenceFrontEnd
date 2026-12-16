import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'

type BandDetailRow = { labelKey: string; textKey: string }
type BandCell = { kind: 'good' | 'bad'; labelKey: string; textKey: string; details?: ReadonlyArray<BandDetailRow> }
export type BandRow = { labelKey: string; bandTagKey?: string; cells: BandCell[] }

export function CompareBand({ rows, oursIndex }: { rows: ReadonlyArray<BandRow>; oursIndex: number }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-4">
      {rows.map((row) => (
        <div key={row.labelKey} className="min-w-0 border border-enterprise-border bg-enterprise-surface">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-enterprise-border bg-enterprise-bg px-5 py-3.5 sm:px-6">
            <p className="font-sans text-sm font-semibold leading-6 text-enterprise-text sm:text-base">{t(row.labelKey)}</p>
            {row.bandTagKey ? (
              <span className="border border-enterprise-border px-2 py-0.5 font-mono text-eyebrow text-enterprise-subtle">
                {t(row.bandTagKey)}
              </span>
            ) : null}
          </div>
          <div className="grid gap-px bg-enterprise-border md:grid-cols-2">
            {row.cells.map((cell, i) => {
              const isOurs = i === oursIndex
              return (
                <div
                  key={cell.textKey}
                  className={`flex items-start gap-3.5 p-5 sm:p-6 ${
                    isOurs
                      ? 'bg-enterprise-surface ring-1 ring-inset ring-enterprise-indigo/30'
                      : 'bg-enterprise-bg/70'
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center border ${
                      cell.kind === 'good'
                        ? 'border-enterprise-success/40 bg-enterprise-success/10 text-enterprise-success'
                        : 'border-enterprise-danger/40 bg-enterprise-danger/10 text-enterprise-danger'
                    }`}
                  >
                    {cell.kind === 'good' ? (
                      <Check className="h-3.5 w-3.5" aria-label="✓" />
                    ) : (
                      <X className="h-3.5 w-3.5" aria-label="✕" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`font-sans text-sm font-semibold leading-6 ${
                        isOurs ? 'text-enterprise-indigo' : 'text-enterprise-subtle'
                      }`}
                    >
                      {t(cell.labelKey)}
                    </p>
                    <p className={`mt-1 text-sm leading-6 ${isOurs ? 'text-enterprise-text' : 'text-enterprise-muted'}`}>
                      {t(cell.textKey)}
                    </p>
                    {cell.details && cell.details.length > 0 ? (
                      <dl className="mt-4 divide-y divide-enterprise-border border-t border-enterprise-border">
                        {cell.details.map((detail) => (
                          <div key={detail.labelKey} className="grid grid-cols-[80px_minmax(0,1fr)] gap-3 py-2.5 text-xs leading-5 sm:text-sm sm:leading-6">
                            <dt className="font-mono text-xs text-enterprise-subtle">{t(detail.labelKey)}</dt>
                            <dd className={isOurs ? 'text-enterprise-text' : 'text-enterprise-muted'}>{t(detail.textKey)}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
