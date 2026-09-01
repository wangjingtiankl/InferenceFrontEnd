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

// canonical single source — variant + human label + hint. Add new lifecycle states here once.
const STATE_CONFIG: Record<string, { variant: BadgeVariant; label: string; hint: string }> = {
  // deployment 9
  creating: { variant: 'info', label: '正在创建…', hint: '约10秒' },
  provisioning: { variant: 'info', label: '正在准备算力…', hint: '约2分钟' },
  loading: { variant: 'info', label: '正在加载模型…', hint: '约40秒' },
  ready: { variant: 'success', label: '已就绪 · 可调用', hint: '' },
  idle: { variant: 'success', label: '已就绪（空闲）', hint: '' },
  scaling_down: { variant: 'warning', label: '正在释放资源…', hint: '约30秒' },
  scaled_to_zero: { variant: 'warning', label: '已休眠 · 调用即唤醒', hint: '' },
  cold_starting: { variant: 'info', label: '按需唤醒中…', hint: '5秒后自动重试' },
  failed: { variant: 'danger', label: '未就绪', hint: '查看原因' },
  // training 10
  queued: { variant: 'info', label: '排队中…', hint: '' },
  initializing: { variant: 'info', label: '初始化中…', hint: '约1分钟' },
  running: { variant: 'info', label: '训练中…', hint: '' },
  checkpointing: { variant: 'info', label: '保存进度中…', hint: '' },
  finalizing: { variant: 'info', label: '收尾中…', hint: '' },
  completed: { variant: 'success', label: '已完成', hint: '' },
  cancelling: { variant: 'warning', label: '取消中…', hint: '' },
  cancelled: { variant: 'danger', label: '已取消', hint: '' },
  // model version extras — share palette, not new colors
  available: { variant: 'success', label: '可用', hint: '' },
  validating: { variant: 'info', label: '校验中…', hint: '' },
  deleted: { variant: 'danger', label: '已删除', hint: '' },
  deprecated: { variant: 'warning', label: '已弃用', hint: '' },
}

export function stateBadge(state: string): BadgeVariant {
  const normalized = normalizeState(state)
  return STATE_CONFIG[normalized]?.variant ?? 'secondary'
}

export function stateColorHex(state: string): string {
  const normalized = normalizeState(state)
  const v = stateBadge(normalized)
  return STATE_HEX[v] ?? STATE_HEX.secondary
}

export function humanStateLabel(state: string): { label: string; hint: string } {
  const n = normalizeState(state)
  const cfg = STATE_CONFIG[n]
  if (cfg) return { label: cfg.label, hint: cfg.hint }
  return { label: state, hint: '' }
}
