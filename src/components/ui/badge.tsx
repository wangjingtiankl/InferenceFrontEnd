import * as React from 'react'
import { cn } from '@/lib/utils'

const colors = {
  default: 'bg-enterprise-indigo text-enterprise-on-accent border-transparent',
  secondary: 'bg-enterprise-surface text-enterprise-muted border-enterprise-border',
  success: 'bg-enterprise-success/15 text-enterprise-success border-enterprise-success/20',
  warning: 'bg-enterprise-warning/15 text-enterprise-warning border-enterprise-warning/20',
  danger: 'bg-enterprise-danger/15 text-enterprise-danger border-enterprise-danger/20',
  info: 'bg-enterprise-indigo/15 text-enterprise-indigo border-enterprise-indigo/20',
  outline: 'border border-enterprise-border text-enterprise-muted bg-enterprise-bg',
} as const

export type BadgeVariant = keyof typeof colors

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

export const STATE_COLOR: Record<BadgeVariant, string> = {
  success: 'rgb(var(--enterprise-success-solid))',
  danger: 'rgb(var(--enterprise-danger-solid))',
  warning: 'rgb(var(--enterprise-warning-solid))',
  info: 'rgb(var(--enterprise-indigo-solid))',
  secondary: 'var(--enterprise-muted)',
  default: 'rgb(var(--enterprise-indigo-solid))',
  outline: 'var(--enterprise-muted)',
}

export const STATE_PILL_TEXT: Record<BadgeVariant, string> = {
  default: 'text-enterprise-indigo',
  secondary: '',
  success: 'text-enterprise-success',
  warning: 'text-enterprise-warning',
  danger: 'text-enterprise-danger',
  info: 'text-enterprise-indigo',
  outline: '',
}

export type StateDomain = 'deployment' | 'training' | 'eval' | 'contract' | 'balance' | 'project' | 'serverless'

type Translator = (key: string, opts?: Record<string, unknown>) => string

export const STATE_CONFIG: Record<string, { variant: BadgeVariant; labelKey: string; hintKey?: string }> = {
  creating: { variant: 'info', labelKey: 'state.deployment.creating' },
  provisioning: { variant: 'info', labelKey: 'state.deployment.provisioning' },
  loading: { variant: 'info', labelKey: 'state.deployment.loading' },
  ready: { variant: 'success', labelKey: 'state.deployment.ready' },
  idle: { variant: 'success', labelKey: 'state.deployment.idle' },
  scaling_down: { variant: 'warning', labelKey: 'state.deployment.scaling_down' },
  scaled_to_zero: { variant: 'warning', labelKey: 'state.deployment.scaled_to_zero' },
  cold_starting: { variant: 'info', labelKey: 'state.deployment.cold_starting', hintKey: 'state.hint.coldStartRetry' },
  training_hold: { variant: 'warning', labelKey: 'state.deployment.training_hold' },
  failed: { variant: 'danger', labelKey: 'state.deployment.failed', hintKey: 'state.hint.viewReason' },
  queued: { variant: 'info', labelKey: 'state.training.queued' },
  provisioning_training: { variant: 'info', labelKey: 'state.training.provisioning' },
  initializing: { variant: 'info', labelKey: 'state.training.initializing' },
  running: { variant: 'info', labelKey: 'state.training.running' },
  checkpointing: { variant: 'info', labelKey: 'state.training.checkpointing' },
  finalizing: { variant: 'info', labelKey: 'state.training.finalizing' },
  completed: { variant: 'success', labelKey: 'state.training.completed' },
  cancelling: { variant: 'warning', labelKey: 'state.training.cancelling' },
  cancelled: { variant: 'secondary', labelKey: 'state.training.cancelled' },
  failed_training: { variant: 'danger', labelKey: 'state.training.failed', hintKey: 'state.hint.viewReason' },
  active: { variant: 'success', labelKey: 'state.model.active' },
  available: { variant: 'success', labelKey: 'state.version.available' },
  validating: { variant: 'info', labelKey: 'state.version.validating' },
  deleted: { variant: 'danger', labelKey: 'state.version.deleted' },
  deprecated: { variant: 'warning', labelKey: 'state.version.deprecated' },
  queuing: { variant: 'info', labelKey: 'state.serverless.queuing' },
  needs_attention: { variant: 'warning', labelKey: 'state.serverless.needs_attention' },
  undeployable: { variant: 'danger', labelKey: 'state.serverless.undeployable' },
  eval_queued: { variant: 'info', labelKey: 'state.eval.queued' },
  eval_running: { variant: 'info', labelKey: 'state.eval.running' },
  eval_completed: { variant: 'success', labelKey: 'state.eval.completed' },
  eval_failed: { variant: 'danger', labelKey: 'state.eval.failed', hintKey: 'state.hint.viewReason' },
  contract_draft: { variant: 'secondary', labelKey: 'state.contract.draft' },
  contract_confirmed: { variant: 'info', labelKey: 'state.contract.confirmed' },
  contract_settled: { variant: 'success', labelKey: 'state.contract.settled' },
  contract_cancelled: { variant: 'secondary', labelKey: 'state.contract.cancelled' },
  balance_active: { variant: 'success', labelKey: 'state.balance.active' },
  balance_expired: { variant: 'warning', labelKey: 'state.balance.expired' },
  balance_breakage: { variant: 'secondary', labelKey: 'state.balance.breakage' },
  project_active: { variant: 'success', labelKey: 'state.project.active' },
  project_archived: { variant: 'secondary', labelKey: 'state.project.archived' },
}

function resolveConfig(normalized: string, domain?: StateDomain) {
  if (domain && domain !== 'deployment' && domain !== 'training') {
    const domainCfg = STATE_CONFIG[`${domain}_${normalized}`]
    if (domainCfg) return domainCfg
  }
  if (normalized === 'failed') {
    return STATE_CONFIG[domain === 'training' ? 'failed_training' : 'failed']
  }
  if (normalized === 'provisioning') {
    return STATE_CONFIG[domain === 'training' ? 'provisioning_training' : 'provisioning']
  }
  return STATE_CONFIG[normalized]
}

export function stateBadge(state: string, domain?: StateDomain): BadgeVariant {
  return resolveConfig(normalizeState(state), domain)?.variant ?? 'secondary'
}

export function statePillTextClass(state: string, domain?: StateDomain): string {
  return STATE_PILL_TEXT[stateBadge(state, domain)]
}

export function stateColorHex(state: string): string {
  const v = stateBadge(state)
  return STATE_COLOR[v] ?? STATE_COLOR.secondary
}

export function humanStateLabel(
  state: string,
  opts?: { t?: Translator; domain?: StateDomain },
): { label: string; hint: string } {
  const n = normalizeState(state)
  const cfg = resolveConfig(n, opts?.domain)
  if (!opts?.t || !cfg) return { label: state, hint: '' }
  return {
    label: opts.t(cfg.labelKey, { defaultValue: state }),
    hint: cfg.hintKey ? String(opts.t(cfg.hintKey, { defaultValue: '' })) : '',
  }
}
