import * as React from 'react'
import { Loader2 } from '@/components/ui/icon'
import { cn } from '@/lib/utils'

export type TerminalCardProps = React.HTMLAttributes<HTMLDivElement> & {
  title?: string
  subtitle?: string
  headerAction?: React.ReactNode
  loading?: boolean
  disabled?: boolean
  padded?: boolean
}

/**
 * TerminalCard — light terminal: header mono, body, uses surface-blueprint/surface-terminal.
 * Outer: border-blueprint bg-surface-blueprint shadow-none.
 * Header: mono, border-b border-blueprint, bg-surface-blueprint (light) with optional terminal variant.
 * Body: bg-surface-blueprint, mono-friendly.
 * Handles hover / focus-visible (ring-venom) / disabled / loading / prefers-reduced-motion.
 */
export const TerminalCard = React.forwardRef<HTMLDivElement, TerminalCardProps>(
  (
    {
      className,
      title,
      subtitle,
      headerAction,
      children,
      loading = false,
      disabled = false,
      padded = true,
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || loading

    return (
      <div
        ref={ref}
        className={cn(
          'relative overflow-hidden border border-blueprint bg-surface-blueprint shadow-none',
          'transition-colors duration-fast motion-reduce:transition-none',
          'hover:border-blueprint',
          'focus-within:ring-2 focus-within:ring-venom focus-within:ring-offset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-venom',
          isDisabled ? 'pointer-events-none opacity-50' : null,
          loading ? 'cursor-wait' : null,
          className,
        )}
        aria-busy={loading || undefined}
        aria-disabled={isDisabled || undefined}
        {...props}
      >
        {(title || subtitle || headerAction) && (
          <div
            className={cn(
              'flex items-center justify-between gap-2 border-b border-blueprint bg-surface-blueprint px-3 py-2',
              'transition-colors duration-fast motion-reduce:transition-none',
            )}
          >
            <div className="min-w-0 flex-1">
              {title ? (
                <div className="truncate font-mono text-xs font-medium tabular-nums tracking-wide text-ink">
                  {title}
                </div>
              ) : null}
              {subtitle ? (
                <div className="truncate font-mono text-xs tabular-nums text-ink-muted">{subtitle}</div>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {loading ? (
                <Loader2
                  className="h-3.5 w-3.5 text-ink-muted motion-safe:animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : null}
              {headerAction ? <div className="flex items-center gap-1">{headerAction}</div> : null}
            </div>
          </div>
        )}
        <div className={cn(padded ? 'p-4' : 'p-0', 'bg-surface-blueprint text-sm text-ink')}>
          {children}
        </div>
        {loading && !title ? (
          <span className="pointer-events-none absolute right-3 top-3">
            <Loader2
              className="h-3.5 w-3.5 text-ink-muted motion-safe:animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          </span>
        ) : null}
      </div>
    )
  },
)
TerminalCard.displayName = 'TerminalCard'

export type TerminalHeaderProps = React.HTMLAttributes<HTMLDivElement> & {
  mono?: boolean
}

export function TerminalHeader({ className, mono = true, ...props }: TerminalHeaderProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 border-b border-blueprint bg-surface-blueprint px-3 py-2',
        mono ? 'font-mono text-xs tabular-nums tracking-wide text-ink-muted' : 'text-xs text-ink-muted',
        className,
      )}
      {...props}
    />
  )
}

export function TerminalBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('bg-surface-blueprint p-4 text-sm text-ink', className)} {...props} />
}

/**
 * Terminal surface variant — dark terminal chrome (bg-surface-terminal) for code/stream blocks.
 * Uses bg-surface-terminal for header/body when a dark terminal is needed, preserving
 * light TerminalCard default for paper. Provide explicit choice for tickets needing dark fallback.
 */
export function TerminalCardDark({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'overflow-hidden border border-blueprint bg-surface-terminal shadow-none',
        'transition-colors duration-fast motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  )
}
