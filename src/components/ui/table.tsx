import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

export type Density = 'comfortable' | 'compact'
export type Column<T> = { id: string; header: string; cell: (row: T, idx: number) => React.ReactNode; headerClassName?: string; cellClassName?: string }
export type TableProps<T> = {
  caption: string; columns: Column<T>[]; data: T[]; density?: Density
  emptyText?: string; ariaLabel?: string
  getRowId?: (row: T, idx: number) => string; className?: string
}

export function Table<T>({ caption, columns, data, density = 'comfortable', emptyText, ariaLabel, getRowId, className }: TableProps<T>) {
  const { t } = useTranslation()
  const pad = density === 'compact' ? 'px-3 py-1.5' : 'px-3 py-2.5'
  const resolvedEmptyText = emptyText ?? t('common.noData')
  return (
    <div className={cn('overflow-hidden rounded-none bg-enterprise-surface shadow-none motion-reduce:transition-none', className)}>
      <div className="overflow-x-auto scroll-hint-x">
        <table className="w-full text-left text-sm" aria-label={ariaLabel}>
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-enterprise-raised text-enterprise-text">
            <tr>
              {columns.map((col) => (
                <th key={col.id} scope="col" className={cn('whitespace-nowrap text-xs font-medium tracking-wide text-enterprise-muted', pad, col.headerClassName)}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-enterprise-border bg-enterprise-surface">
            {data.length === 0 ? (
              <tr><td colSpan={columns.length} className={cn('border border-dashed border-enterprise-border bg-enterprise-bg text-center text-sm text-enterprise-muted', pad)}>{resolvedEmptyText}</td></tr>
            ) : data.map((row, idx) => {
                const rowId = getRowId ? getRowId(row, idx) : String(idx)
                return (
                  <tr key={rowId} className="motion-transition-fast motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">
                    {columns.map((col) => <td key={col.id} className={cn('break-words text-sm tabular-nums text-enterprise-text', pad, col.cellClassName)}>{col.cell(row, idx)}</td>)}
                  </tr>
                )
              })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
