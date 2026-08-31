import * as React from 'react'
import { cn } from '@/lib/utils'

const colors = {
  default: 'bg-[#6366F1] text-white border-transparent',
  secondary: 'bg-[#111113] text-[#A1A1AA] border-[#222225]',
  success: 'bg-[#22c55e]/15 text-[#22c55e] border-[#22c55e]/20',
  warning: 'bg-[#f59e0b]/15 text-[#f59e0b] border-[#f59e0b]/20',
  danger: 'bg-[#ef4444]/15 text-[#ef4444] border-[#ef4444]/20',
  info: 'bg-[#6366F1]/15 text-[#6366F1] border-[#6366F1]/20',
  outline: 'border border-[#222225] text-[#A1A1AA] bg-[#000]',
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
        'inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium tracking-tight',
        colors[variant],
        className,
      )}
      {...props}
    />
  )
}

export function normalizeState(label: string): string {
  return label.toLowerCase().trim().replace(/[-_\s]+/g, '_').replace(/^_+|_+$/g, '')
}

export const STATE_HEX: Record<BadgeVariant, string> = {
  success: '#22c55e',
  danger: '#ef4444',
  warning: '#f59e0b',
  info: '#6366F1',
  secondary: '#A1A1AA',
  default: '#6366F1',
  outline: '#A1A1AA',
}

// 9 deployment states + 10 training states (canonical)
export function stateBadge(state: string): BadgeVariant {
  const normalized = normalizeState(state)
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
  return map[normalized] ?? 'secondary'
}

export function stateColorHex(state: string): string {
  const normalized = normalizeState(state)
  const v = stateBadge(normalized)
  return STATE_HEX[v] ?? STATE_HEX.secondary
}
