import * as React from 'react'
import { cn } from '@/lib/utils'

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive'
  size?: 'sm' | 'default' | 'lg' | 'icon'
}

const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
  default:
    'bg-[oklch(0.58_0.14_35)] text-white hover:bg-[oklch(0.52_0.14_35)] shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)] disabled:opacity-50',
  secondary:
    'bg-[oklch(0.98_0.012_75)] text-[oklch(0.21_0.015_55)] border border-[oklch(0.92_0.01_75)] hover:bg-[oklch(0.94_0.012_75)]',
  outline:
    'border border-[oklch(0.92_0.01_75)] bg-white hover:bg-[oklch(0.98_0.012_75)] hover:border-[oklch(0.88_0.01_75)] text-[oklch(0.21_0.015_55)]',
  ghost:
    'hover:bg-[oklch(0.98_0.012_75)] text-[oklch(0.50_0.02_55)] hover:text-[oklch(0.21_0.015_55)]',
  destructive: 'bg-[oklch(0.62_0.19_25)] text-white hover:bg-[oklch(0.56_0.19_25)]',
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
        'inline-flex items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)] disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
}
