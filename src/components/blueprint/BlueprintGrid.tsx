import * as React from 'react'
import { cn } from '@/lib/utils'

export type BlueprintGridProps = React.HTMLAttributes<HTMLDivElement> & {
  cols?: 1 | 2 | 3 | 4
  loading?: boolean
  disabled?: boolean
}

/**
 * BlueprintGrid — gap-px bg-[#222225] grid wrapper.
 * Hairline 1px lines via gap-px + bg-[#222225]; children cells must set bg-[#111113].
 * No shadow; focus-visible ring-[#6366F1] when tabbable.
 */
export const BlueprintGrid = React.forwardRef<HTMLDivElement, BlueprintGridProps>(
  ({ className, children, cols = 1, loading = false, disabled = false, ...props }, ref) => {
    const colsClass =
      cols === 1
        ? 'grid-cols-1'
        : cols === 2
          ? 'grid-cols-1 md:grid-cols-2'
          : cols === 3
            ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
            : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'

    return (
      <div
        ref={ref}
        className={cn(
          'grid gap-px bg-[#222225] border border-[#222225] shadow-none overflow-hidden rounded-none',
          colsClass,
          'transition-colors duration-fast motion-reduce:transition-none',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset',
          disabled ? 'pointer-events-none opacity-50' : null,
          loading ? 'cursor-wait opacity-80' : null,
          className,
        )}
        aria-busy={loading || undefined}
        aria-disabled={disabled || undefined}
        {...props}
      >
        {children}
      </div>
    )
  },
)
BlueprintGrid.displayName = 'BlueprintGrid'

export type BlueprintGridCellProps = React.HTMLAttributes<HTMLDivElement> & {
  loading?: boolean
  disabled?: boolean
  interactive?: boolean
}

/**
 * BlueprintGridCell — default cell for BlueprintGrid. Use bg-[#111113] to reveal hairline.
 */
export const BlueprintGridCell = React.forwardRef<HTMLDivElement, BlueprintGridCellProps>(
  ({ className, children, loading = false, disabled = false, interactive = false, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'min-w-0 bg-[#111113] p-4 shadow-none rounded-none border-0',
          'transition-colors duration-fast motion-reduce:transition-none',
          interactive
            ? 'hover:bg-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset motion-safe:hover:bg-[#0a0a0a]'
            : null,
          disabled ? 'pointer-events-none opacity-50' : null,
          loading ? 'cursor-wait' : null,
          className,
        )}
        aria-busy={loading || undefined}
        aria-disabled={disabled || undefined}
        {...props}
      >
        {children}
      </div>
    )
  },
)
BlueprintGridCell.displayName = 'BlueprintGridCell'
