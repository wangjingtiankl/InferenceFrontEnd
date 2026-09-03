import * as React from 'react'
import { cn } from '@/lib/utils'

export type BlueprintShellProps = React.HTMLAttributes<HTMLDivElement> & {
  loading?: boolean
  disabled?: boolean
}

/**
 * BlueprintShell — outer hairline shell max-w 1280, border-enterprise-border, no shadow.
 * Handles default / hover / focus-visible (ring-enterprise-indigo) / disabled / loading
 * and respects prefers-reduced-motion via crossfade/instant fallback.
 */
export const BlueprintShell = React.forwardRef<HTMLDivElement, BlueprintShellProps>(
  ({ className, children, loading = false, disabled = false, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'relative mx-auto w-full max-w-[1280px] overflow-hidden rounded-none border border-enterprise-border bg-enterprise-bg shadow-none',
          // motion: color/border crossfade only, instant when reduced
          'transition-colors duration-fast motion-reduce:transition-none',
          // hover: subtle border intensify without shadow
          'hover:border-enterprise-border-strong',
          // focus-visible: indigo ring
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg',
          disabled ? 'pointer-events-none opacity-50' : null,
          loading ? 'cursor-wait' : null,
          className,
        )}
        aria-busy={loading || undefined}
        aria-disabled={disabled || undefined}
        {...props}
      >
        {children}
        {loading ? (
          <span
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#000]/60 backdrop-blur-[1px] motion-safe:transition-opacity motion-reduce:transition-none"
            aria-hidden="true"
          >
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-enterprise-muted border-t-transparent motion-reduce:animate-none" />
          </span>
        ) : null}
      </div>
    )
  },
)
BlueprintShell.displayName = 'BlueprintShell'
