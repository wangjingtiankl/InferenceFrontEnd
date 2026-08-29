import * as React from 'react'
import { cn } from '@/lib/utils'

type Variant = 'default' | 'outline' | 'ghost'
type Size = 'sm' | 'default' | 'icon'

const variantClasses: Record<Variant, string> = {
  default:
    'bg-clay text-white hover:bg-clay shadow-clay-glow dark:shadow-none dark:border dark:border-clay/20',
  outline:
    'border border-line bg-white hover:bg-surface-sunken text-ink dark:bg-surface dark:border-line dark:hover:bg-surface-sunken dark:text-ink',
  ghost:
    'text-ink-muted hover:bg-surface-sunken hover:text-ink dark:text-ink-muted dark:hover:bg-surface-sunken dark:hover:text-ink',
}

const sizeClasses: Record<Size, string> = {
  sm: 'h-7 w-7 rounded-xl',
  default: 'h-9 w-9 rounded-xl',
  icon: 'h-9 w-9 rounded-xl',
}

/**
 * Icon-only button — requires an accessible name.
 * Enforces `aria-label` or `aria-labelledby` at the type level so a caller
 * cannot render an unlabeled icon button without a TypeScript error.
 */
type AccessibleName =
  | { 'aria-label': string; 'aria-labelledby'?: never }
  | { 'aria-label'?: never; 'aria-labelledby': string }

export type IconButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'aria-labelledby'> &
  AccessibleName & {
    variant?: Variant
    size?: Size
  }

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, variant = 'ghost', size = 'icon', children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center font-medium motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom focus-visible:ring-offset-1 focus-visible:ring-offset-surface-blueprint disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none',
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {children}
      </button>
    )
  },
)
IconButton.displayName = 'IconButton'
