import * as React from 'react'
import { cn } from '@/lib/utils'

export type BlueprintGridProps = React.HTMLAttributes<HTMLDivElement> & {
  cols?: 1 | 2 | 3 | 4
}

/**
 * BlueprintGrid — gap-px bg-enterprise-border grid wrapper.
 * Hairline 1px lines via gap-px + bg-enterprise-border; children cells must set bg-enterprise-surface.
 * No shadow; focus-visible ring-enterprise-indigo when tabbable.
 */
export const BlueprintGrid = React.forwardRef<HTMLDivElement, BlueprintGridProps>(
  ({ className, children, cols = 1, ...props }, ref) => {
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
          'grid gap-px bg-enterprise-border border border-enterprise-border shadow-none overflow-hidden rounded-none',
          colsClass,
          'transition-colors duration-fast motion-reduce:transition-none',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    )
  },
)
BlueprintGrid.displayName = 'BlueprintGrid'

export type BlueprintGridCellProps = React.HTMLAttributes<HTMLDivElement>

/**
 * BlueprintGridCell — default cell for BlueprintGrid. Use bg-enterprise-surface to reveal hairline.
 */
export const BlueprintGridCell = React.forwardRef<HTMLDivElement, BlueprintGridCellProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'min-w-0 bg-enterprise-surface p-4 shadow-none rounded-none border-0',
          'transition-colors duration-fast motion-reduce:transition-none',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    )
  },
)
BlueprintGridCell.displayName = 'BlueprintGridCell'
