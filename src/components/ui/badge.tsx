import { cn } from '@/lib/utils'

const colors: Record<string, string> = {
  default: 'bg-zinc-900 text-white',
  secondary: 'bg-zinc-100 text-zinc-900',
  success: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-100 text-amber-800 border-amber-200',
  danger: 'bg-red-100 text-red-800 border-red-200',
  info: 'bg-blue-100 text-blue-800 border-blue-200',
  outline: 'border border-zinc-200 text-zinc-700',
}

export function Badge({ variant = 'default', className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof colors }) {
  return <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold', colors[variant], className)} {...props} />
}

export function stateBadge(state: string) {
  const map: Record<string, keyof typeof colors> = {
    ready: 'success', idle: 'success', available: 'success', completed: 'success',
    creating: 'info', provisioning: 'info', loading: 'info', cold_starting: 'info', running: 'info', initializing: 'info', checkpointing: 'info', finalizing: 'info', queued: 'info',
    scaling_down: 'warning', scaled_to_zero: 'warning', cancelling: 'warning',
    failed: 'danger', cancelled: 'danger', deleted: 'danger', deprecated: 'warning',
    validating: 'info',
  }
  return map[state] ?? 'secondary'
}
