import * as React from 'react'
import { cn } from '@/lib/utils'

const colors = {
  default: 'bg-ink text-white border-transparent dark:bg-white dark:text-background dark:border-line',
  secondary: 'bg-surface-sunken text-ink border-line dark:bg-surface-sunken dark:text-ink dark:border-line',
  success: 'bg-sage/10 text-sage border-sage/20 dark:bg-sage/15 dark:text-sage dark:border-sage/30',
  warning: 'bg-clay/10 text-clay border-clay/20 dark:bg-clay/15 dark:text-clay dark:border-clay/30',
  danger: 'bg-destructive/10 text-destructive border-destructive/20 dark:bg-destructive/15 dark:text-destructive dark:border-destructive/30',
  info: 'bg-sage/10 text-ink border-ink/10 dark:bg-white/10 dark:text-ink dark:border-white/15',
  outline: 'border border-line text-ink bg-white dark:bg-surface dark:text-ink dark:border-line',
} as const

type BadgeVariant = keyof typeof colors

export function Badge({
  variant = 'default',
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        colors[variant],
        className,
      )}
      {...props}
    />
  )
}

// 9 deployment states + 10 training states (canonical)
export function stateBadge(state: string): BadgeVariant {
  const map: Record<string, BadgeVariant> = {
    // deployment 9: creating, provisioning, loading, ready, idle, scaling_down, scaled_to_zero, cold_starting, failed
    creating: 'info',
    provisioning: 'info',
    loading: 'info',
    ready: 'success',
    idle: 'success',
    scaling_down: 'warning',
    scaled_to_zero: 'warning',
    cold_starting: 'info',
    failed: 'danger',
    // training 10: queued, provisioning, initializing, running, checkpointing, finalizing, completed, failed, cancelling, cancelled
    queued: 'info',
    initializing: 'info',
    running: 'info',
    checkpointing: 'info',
    finalizing: 'info',
    completed: 'success',
    cancelling: 'warning',
    cancelled: 'danger',
    // model version extras (validating→available lifecycle) — share palette, not new colors
    available: 'success',
    validating: 'info',
    deleted: 'danger',
    deprecated: 'warning',
  }
  return map[state] ?? 'secondary'
}
