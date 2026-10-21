import * as React from 'react'
import { cn } from '@/lib/utils'

export type AnnouncementPillVariant = 'default' | 'warning' | 'danger'
export type AnnouncementPillSize = 'sm'

const variantClasses: Record<AnnouncementPillVariant, string> = {
  default: 'border-enterprise-border bg-enterprise-surface text-enterprise-text hover:bg-enterprise-raised',
  warning: 'border-enterprise-indigo/20 bg-enterprise-indigo/10 text-enterprise-indigo hover:bg-enterprise-indigo/15',
  danger: 'border-enterprise-danger/20 bg-enterprise-danger/10 text-enterprise-danger hover:bg-enterprise-danger/15',
}

const sizeClasses: Record<AnnouncementPillSize, string> = {
  sm: 'px-2 py-0.5 text-xs',
}

/**
 * AnnouncementPill — mono pill for the playground status signals (cold start, rate limit).
 * Handles default / hover / focus-visible (ring-enterprise-indigo) / prefers-reduced-motion.
 * Enterprise Black: bg-enterprise-surface / border-enterprise-border / indigo ring, mono.
 */
export type AnnouncementPillProps = React.HTMLAttributes<HTMLSpanElement> & {
  variant?: AnnouncementPillVariant
  size?: AnnouncementPillSize
}

export function AnnouncementPill({ className, variant = 'default', size = 'sm', children, ...props }: AnnouncementPillProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-mono font-medium tabular-nums shadow-none',
        'transition-colors duration-fast motion-reduce:transition-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
    </span>
  )
}
