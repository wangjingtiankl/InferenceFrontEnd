import * as React from 'react'
import { cn } from '@/lib/utils'

const colors = {
  default: 'bg-zinc-900 text-white border-transparent',
  secondary: 'bg-zinc-100 text-zinc-900 border-zinc-200',
  success: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-100 text-amber-800 border-amber-200',
  danger: 'bg-red-100 text-red-800 border-red-200',
  info: 'bg-blue-100 text-blue-800 border-blue-200',
  outline: 'border border-zinc-200 text-zinc-700 bg-white',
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
