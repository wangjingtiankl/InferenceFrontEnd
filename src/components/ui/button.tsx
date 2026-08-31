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
    'bg-[#6366F1] text-white hover:bg-[#6366F1]/90 border border-transparent shadow-none disabled:bg-[#6366F1]/60 disabled:text-white/90 disabled:border-transparent motion-reduce:transition-none',
  secondary:
    'bg-[#111113] text-[#FAFAFA] border border-[#222225] hover:bg-[#0a0a0a] hover:border-[#2a2a2e] disabled:bg-[#111113]/60 disabled:text-[#A1A1AA] disabled:border-[#222225] motion-reduce:transition-none',
  outline:
    'border border-[#222225] bg-[#000] hover:bg-[#111113] hover:border-[#3f3f46] text-[#FAFAFA] disabled:bg-[#000]/50 disabled:text-[#71717a] disabled:border-[#222225] motion-reduce:transition-none',
  ghost:
    'border border-transparent hover:bg-[#111113] text-[#A1A1AA] hover:text-[#FAFAFA] disabled:text-[#71717a]/60 disabled:bg-transparent motion-reduce:transition-none',
  destructive:
    'bg-[#ef4444] text-white hover:bg-[#ef4444]/90 border border-transparent shadow-none disabled:bg-[#ef4444]/60 disabled:text-white/90 disabled:border-transparent motion-reduce:transition-none',
}

const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-8 px-4 text-xs rounded-full',
  default: 'h-10 px-5 py-2 text-xs rounded-full',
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
          'inline-flex items-center justify-center font-mono text-xs font-medium tracking-tight motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] disabled:pointer-events-none disabled:cursor-not-allowed motion-reduce:transition-none',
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
