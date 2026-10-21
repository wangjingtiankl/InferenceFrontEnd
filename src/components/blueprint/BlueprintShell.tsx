import * as React from 'react'
import { cn } from '@/lib/utils'

export type BlueprintShellProps = React.HTMLAttributes<HTMLDivElement>

/**
 * BlueprintShell — outer hairline shell max-w 1280, border-enterprise-border, no shadow.
 * Handles default / hover / focus-visible (ring-enterprise-indigo) and respects
 * prefers-reduced-motion via crossfade/instant fallback.
 */
export const BlueprintShell = React.forwardRef<HTMLDivElement, BlueprintShellProps>(
  ({ className, children, ...props }, ref) => {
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
          className,
        )}
        {...props}
      >
        {children}
      </div>
    )
  },
)
BlueprintShell.displayName = 'BlueprintShell'
