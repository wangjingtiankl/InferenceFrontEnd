import * as React from 'react'
import { cn } from '@/lib/utils'

export type BlueprintShellProps = React.HTMLAttributes<HTMLDivElement>

export const BlueprintShell = React.forwardRef<HTMLDivElement, BlueprintShellProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'workspace-page relative mx-auto w-full max-w-[1280px] overflow-hidden rounded-none border border-enterprise-border bg-enterprise-bg shadow-none',
          'transition-colors duration-fast motion-reduce:transition-none',
          'hover:border-enterprise-border-strong',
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
