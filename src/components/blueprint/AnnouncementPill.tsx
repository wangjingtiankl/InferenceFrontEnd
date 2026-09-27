import * as React from 'react'
import { Loader2 } from '@/components/ui/icon'
import { cn } from '@/lib/utils'

export type AnnouncementPillVariant = 'default' | 'venom' | 'goat' | 'clay' | 'outline' | 'success' | 'info' | 'warning' | 'danger'
export type AnnouncementPillSize = 'sm' | 'md'

const variantClasses: Record<AnnouncementPillVariant, string> = {
  default: 'border-enterprise-border bg-enterprise-surface text-enterprise-text hover:bg-enterprise-raised',
  outline: 'border-enterprise-border bg-transparent text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text',
  venom: 'border-enterprise-success/20 bg-enterprise-success/10 text-enterprise-success hover:bg-enterprise-success/15',
  success: 'border-enterprise-success/20 bg-enterprise-success/10 text-enterprise-success hover:bg-enterprise-success/15',
  goat: 'border-enterprise-indigo/20 bg-enterprise-indigo/10 text-enterprise-indigo hover:bg-enterprise-indigo/15',
  info: 'border-enterprise-indigo/20 bg-enterprise-indigo/10 text-enterprise-indigo hover:bg-enterprise-indigo/15',
  clay: 'border-enterprise-indigo/20 bg-enterprise-indigo/10 text-enterprise-indigo hover:bg-enterprise-indigo/15',
  warning: 'border-enterprise-indigo/20 bg-enterprise-indigo/10 text-enterprise-indigo hover:bg-enterprise-indigo/15',
  danger: 'border-enterprise-danger/20 bg-enterprise-danger/10 text-enterprise-danger hover:bg-enterprise-danger/15',
}

const sizeClasses: Record<AnnouncementPillSize, string> = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2.5 py-1 text-xs',
}

/**
 * AnnouncementPill — mono pill variants for cold_start, rate-limit, hero mono action.
 * Handles default / hover / focus-visible (ring-enterprise-indigo) / disabled / loading / prefers-reduced-motion.
 * Enterprise Black: bg-enterprise-surface / border-enterprise-border / indigo ring, mono.
 */
export type AnnouncementPillProps = React.HTMLAttributes<HTMLSpanElement> & {
  variant?: AnnouncementPillVariant
  size?: AnnouncementPillSize
  loading?: boolean
  disabled?: boolean
  href?: string
  onClick?: React.MouseEventHandler<HTMLElement>
}

export function AnnouncementPill({
  className,
  variant = 'default',
  size = 'sm',
  loading = false,
  disabled = false,
  children,
  href,
  onClick,
  ...props
}: AnnouncementPillProps) {
  const isDisabled = disabled || loading
  const isInteractive = Boolean(href || onClick) && !isDisabled

  const base = cn(
    'inline-flex items-center gap-1.5 rounded-full border font-mono font-medium tabular-nums shadow-none',
    'transition-colors duration-fast motion-reduce:transition-none',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg',
    variantClasses[variant],
    sizeClasses[size],
    isDisabled ? 'pointer-events-none opacity-50 cursor-not-allowed' : null,
    loading ? 'cursor-wait' : null,
    isInteractive ? 'cursor-pointer' : null,
    className,
  )

  const inner = (
    <>
      {loading ? (
        <Loader2
          className="h-3 w-3 shrink-0 motion-safe:animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : null}
      <span className="truncate">{children}</span>
    </>
  )

  if (href && !isDisabled) {
    return (
      <a
        href={href}
        onClick={onClick as unknown as React.MouseEventHandler<HTMLAnchorElement>}
        className={base}
        aria-busy={loading || undefined}
        aria-disabled={isDisabled || undefined}
        {...(props as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
      >
        {inner}
      </a>
    )
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick as React.MouseEventHandler<HTMLButtonElement>}
        disabled={isDisabled}
        className={base}
        aria-busy={loading || undefined}
        aria-disabled={isDisabled || undefined}
        {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {inner}
      </button>
    )
  }

  return (
    <span
      className={base}
      aria-busy={loading || undefined}
      aria-disabled={isDisabled || undefined}
      {...props}
    >
      {inner}
    </span>
  )
}
