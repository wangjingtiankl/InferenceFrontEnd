import * as React from 'react'
import { Loader2 } from '@/components/ui/icon'
import { cn } from '@/lib/utils'

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive'
  size?: 'sm' | 'default' | 'lg' | 'icon'
  loading?: boolean
}

const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
  default:
    'bg-enterprise-indigo text-white hover:bg-[#6366F1]/90 border border-transparent shadow-none disabled:bg-[#6366F1]/60 disabled:text-white/90 disabled:border-transparent motion-reduce:transition-none',
  secondary:
    'bg-enterprise-surface text-enterprise-text border border-enterprise-border hover:bg-enterprise-raised hover:border-enterprise-border-strong disabled:bg-enterprise-raised disabled:text-enterprise-muted disabled:border-enterprise-border motion-reduce:transition-none',
  outline:
    'border border-enterprise-border bg-enterprise-bg hover:bg-enterprise-surface hover:border-enterprise-dim text-enterprise-text disabled:bg-enterprise-surface disabled:text-enterprise-subtle disabled:border-enterprise-border motion-reduce:transition-none',
  ghost:
    'border border-transparent hover:bg-enterprise-surface text-enterprise-muted hover:text-enterprise-text disabled:text-enterprise-subtle disabled:bg-transparent motion-reduce:transition-none',
  destructive:
    'bg-enterprise-danger text-white hover:bg-[#ef4444]/90 border border-transparent shadow-none disabled:bg-[#ef4444]/60 disabled:text-white/90 disabled:border-transparent motion-reduce:transition-none',
}

const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-8 px-4 text-sm rounded-full',
  default: 'h-10 px-5 py-2 text-sm rounded-full',
  lg: 'h-11 px-6 text-sm rounded-full',
  icon: 'h-10 w-10 rounded-full',
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', loading = false, disabled, children, ...props }, ref) => {
    const isDisabled = Boolean(disabled || loading)
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center font-mono text-sm font-medium tracking-tight motion-transition-fast motion-safe:active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg disabled:pointer-events-none disabled:cursor-not-allowed motion-reduce:transition-none',
          variants[variant],
          sizes[size],
          loading ? 'cursor-wait' : null,
          className,
        )}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        aria-disabled={isDisabled || undefined}
        {...props}
      >
        {loading ? (
          <Loader2 className="mr-2 h-4 w-4 shrink-0 motion-safe:animate-spin motion-reduce:animate-none" aria-hidden="true" />
        ) : null}
        {children}
      </button>
    )
  },
)
Button.displayName = 'Button'
