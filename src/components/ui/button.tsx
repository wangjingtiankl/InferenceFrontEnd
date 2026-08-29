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
    'bg-clay text-white hover:bg-clay border border-transparent shadow-clay-glow dark:shadow-none dark:border-clay/20 disabled:bg-clay/60 disabled:text-white/90 disabled:shadow-none disabled:border-transparent motion-reduce:transition-none',
  secondary:
    'bg-surface-sunken text-ink border border-line hover:bg-surface-sunken dark:bg-surface-sunken dark:text-ink dark:border-line dark:hover:bg-surface-sunken disabled:bg-surface-sunken/60 disabled:text-ink-muted disabled:border-line motion-reduce:transition-none',
  outline:
    'border border-line bg-white hover:bg-surface-sunken hover:border-line-strong text-ink dark:bg-surface dark:text-ink dark:border-line dark:hover:bg-surface-sunken disabled:bg-surface-sunken/50 disabled:text-ink-muted disabled:border-line motion-reduce:transition-none',
  ghost:
    'border border-transparent hover:bg-surface-sunken text-ink-muted hover:text-ink dark:text-ink-muted dark:hover:bg-surface-sunken dark:hover:text-ink disabled:text-ink-muted/60 disabled:bg-transparent motion-reduce:transition-none',
  destructive:
    'bg-destructive text-white hover:bg-destructive/90 border border-transparent dark:shadow-none disabled:bg-destructive/60 disabled:text-white/90 disabled:border-transparent motion-reduce:transition-none',
}

const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-8 px-3 text-xs rounded-xl',
  default: 'h-9 px-4 py-2 text-sm rounded-xl',
  lg: 'h-10 px-8 text-sm rounded-xl',
  icon: 'h-9 w-9 rounded-xl',
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', loading = false, disabled, children, ...props }, ref) => {
    const isDisabled = Boolean(disabled || loading)
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center font-medium motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-2 focus-visible:ring-offset-surface-blueprint disabled:pointer-events-none disabled:cursor-not-allowed motion-reduce:transition-none',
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
