import * as React from 'react'
import { Loader2 } from '@/components/ui/icon'
import { cn } from '@/lib/utils'

export type AnnouncementPillVariant = 'default' | 'venom' | 'goat' | 'clay' | 'outline' | 'success' | 'info' | 'warning' | 'danger'
export type AnnouncementPillSize = 'sm' | 'md'

const variantClasses: Record<AnnouncementPillVariant, string> = {
  default: 'border-[#222225] bg-[#111113] text-[#FAFAFA] hover:bg-[#0a0a0a]',
  outline: 'border-[#222225] bg-transparent text-[#A1A1AA] hover:bg-[#0a0a0a] hover:text-[#FAFAFA]',
  venom: 'border-[#22c55e]/20 bg-[#22c55e]/10 text-[#22c55e] hover:bg-[#22c55e]/15',
  success: 'border-[#22c55e]/20 bg-[#22c55e]/10 text-[#22c55e] hover:bg-[#22c55e]/15',
  goat: 'border-[#6366F1]/20 bg-[#6366F1]/10 text-[#6366F1] hover:bg-[#6366F1]/15',
  info: 'border-[#6366F1]/20 bg-[#6366F1]/10 text-[#6366F1] hover:bg-[#6366F1]/15',
  clay: 'border-[#6366F1]/20 bg-[#6366F1]/10 text-[#6366F1] hover:bg-[#6366F1]/15',
  warning: 'border-[#6366F1]/20 bg-[#6366F1]/10 text-[#6366F1] hover:bg-[#6366F1]/15',
  danger: 'border-[#ef4444]/20 bg-[#ef4444]/10 text-[#ef4444] hover:bg-[#ef4444]/15',
}

const sizeClasses: Record<AnnouncementPillSize, string> = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2.5 py-1 text-xs',
}

/**
 * AnnouncementPill — mono pill variants for cold_start, rate-limit, hero mono action.
 * Handles default / hover / focus-visible (ring-[#6366F1]) / disabled / loading / prefers-reduced-motion.
 * Enterprise Black: bg-[#111113] / border-[#222225] / indigo ring, mono.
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
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-1 focus-visible:ring-offset-[#000]',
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
