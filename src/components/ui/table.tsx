import * as React from 'react'
import { cn } from '@/lib/utils'
import { ChevronDown, ChevronsUpDown, ChevronUp } from '@/components/ui/icon'

export type Density = 'comfortable' | 'compact'
export type SortDir = 'asc' | 'desc'
export type Column<T> = { id: string; header: string; sortable?: boolean; cell: (row: T, idx: number) => React.ReactNode; headerClassName?: string; cellClassName?: string }
export type TableProps<T> = {
  caption: string; columns: Column<T>[]; data: T[]; sortKey?: string | null; sortDir?: SortDir; onSort?: (k: string) => void
  density?: Density; onDensityChange?: (d: Density) => void; emptyText?: string; ariaLabel?: string
  getRowId?: (row: T, idx: number) => string; onRowClick?: (row: T) => void; selectedId?: string | null; className?: string
}

export function Table<T>({ caption, columns, data, sortKey, sortDir = 'asc', onSort, density = 'comfortable', onDensityChange, emptyText = 'No data.', ariaLabel, getRowId, onRowClick, selectedId, className }: TableProps<T>) {
  const pad = density === 'compact' ? 'px-3 py-1.5' : 'px-3 py-2.5'
  return (
    <div className={cn('overflow-hidden rounded-none border border-blueprint bg-surface-blueprint shadow-none motion-reduce:transition-none', className)}>
      {onDensityChange ? (
        <div className="flex items-center justify-end gap-1 border-b border-blueprint bg-surface-sunken px-2 py-1.5 motion-reduce:transition-none">
          <span className="mr-1 text-xs text-ink-muted">Density</span>
          {(['comfortable', 'compact'] as Density[]).map((d) => (
            <button key={d} type="button" onClick={() => onDensityChange(d)} aria-pressed={density === d} aria-label={`${d} density`}
              className={cn('rounded-control border px-2 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-1 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none', density === d ? 'border-line bg-surface text-ink' : 'border-transparent bg-transparent text-ink-muted hover:bg-surface hover:text-ink')}>
              {d === 'comfortable' ? 'Comfortable' : 'Compact'}
            </button>
          ))}
        </div>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs" aria-label={ariaLabel}>
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-sunken text-ink-muted">
            <tr>
              {columns.map((col) => {
                const active = sortKey === col.id
                const ariaSort: React.AriaAttributes['aria-sort'] = col.sortable ? (active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined
                return (
                  <th key={col.id} scope="col" aria-sort={ariaSort} className={cn('whitespace-nowrap font-mono text-xs font-medium tracking-wide', pad, col.headerClassName)}>
                    {col.sortable && onSort ? (
                      <button type="button" onClick={() => onSort(col.id)} aria-label={`Sort by ${col.header}${active ? `, currently ${sortDir === 'asc' ? 'ascending' : 'descending'}` : ''}`}
                        className="inline-flex items-center gap-1 rounded-control px-1 py-0.5 font-mono text-xs font-medium tracking-wide text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-1 focus-visible:ring-offset-surface-blueprint motion-reduce:transition-none">
                        {col.header}
                        {active ? (sortDir === 'asc' ? <ChevronUp className="h-3 w-3" aria-hidden="true" /> : <ChevronDown className="h-3 w-3" aria-hidden="true" />) : <ChevronsUpDown className="h-3 w-3 opacity-40" aria-hidden="true" />}
                      </button>
                    ) : col.header}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-blueprint bg-surface-blueprint">
            {data.length === 0 ? (
              <tr><td colSpan={columns.length} className={cn('text-center text-ink-muted border border-dashed border-line-strong bg-surface-sunken', pad)}>{emptyText}</td></tr>
            ) : data.map((row, idx) => {
                const rowId = getRowId ? getRowId(row, idx) : String(idx)
                const sel = selectedId != null && rowId === selectedId
                return (
                  <tr key={rowId} onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRowClick(row) } } : undefined}
                    tabIndex={onRowClick ? 0 : undefined} role={onRowClick ? 'button' : undefined} aria-selected={onRowClick ? sel : undefined}
                    className={cn('motion-transition-fast motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-inset', onRowClick ? 'cursor-pointer' : '', sel ? 'bg-clay/[0.06] ring-1 ring-inset ring-clay/15' : onRowClick ? 'hover:bg-surface-sunken/60' : '')}>
                    {columns.map((col) => <td key={col.id} className={cn('break-words font-mono text-xs', pad, col.cellClassName)}>{col.cell(row, idx)}</td>)}
                  </tr>
                )
              })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
