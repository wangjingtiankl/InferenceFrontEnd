import * as React from 'react'
import { cn } from '@/lib/utils'

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive'
  size?: 'sm' | 'default' | 'lg' | 'icon'
}

const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
  default:
    'bg-clay text-white hover:bg-clay shadow-clay-glow disabled:opacity-50',
  secondary:
    'bg-surface-sunken text-ink border border-line hover:bg-surface-sunken',
  outline:
    'border border-line bg-white hover:bg-surface-sunken hover:border-line-strong text-ink',
  ghost:
    'hover:bg-surface-sunken text-ink-muted hover:text-ink',
  destructive: 'bg-destructive text-white hover:bg-destructive',
}

const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-8 px-3 text-xs rounded-xl',
  default: 'h-9 px-4 py-2 text-sm rounded-xl',
  lg: 'h-10 px-8 text-sm rounded-xl',
  icon: 'h-9 w-9 rounded-xl',
}

export function Button({ className, variant = 'default', size = 'default', ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
}
