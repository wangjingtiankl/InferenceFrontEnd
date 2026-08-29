import * as React from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Layers,
  Server,
  Database,
  Activity,
  Search,
  Package,
  SearchX,
} from '@/components/ui/icon'

export type EmptyStateVariant = 'empty' | 'filtered'

export type EmptyStateIllustrationKind =
  | 'models'
  | 'deployments'
  | 'datasets'
  | 'training'
  | 'search'
  | 'generic'

type EmptyStateProps = {
  variant?: EmptyStateVariant
  illustration?: EmptyStateIllustrationKind
  title: string
  description?: string
  action?: React.ReactNode
  secondaryAction?: React.ReactNode
  onClearFilters?: () => void
  clearLabel?: string
  className?: string
}

function Illustration({ kind }: { kind: EmptyStateIllustrationKind }) {
  const iconClass = 'h-7 w-7'
  let node: React.ReactNode
  switch (kind) {
    case 'models':
      node = <Layers className={iconClass} aria-hidden="true" />
      break
    case 'deployments':
      node = <Server className={iconClass} aria-hidden="true" />
      break
    case 'datasets':
      node = <Database className={iconClass} aria-hidden="true" />
      break
    case 'training':
      node = <Activity className={iconClass} aria-hidden="true" />
      break
    case 'search':
      node = <SearchX className={iconClass} aria-hidden="true" />
      break
    default:
      node = <Package className={iconClass} aria-hidden="true" />
      break
  }
  return (
    <div
      aria-hidden="true"
      className="flex h-14 w-14 items-center justify-center rounded-card border border-line bg-surface text-ink-muted shadow-paper"
    >
      {node}
    </div>
  )
}

function FilteredIllustration() {
  return (
    <div
      aria-hidden="true"
      className="flex h-14 w-14 items-center justify-center rounded-card border border-line bg-surface text-ink-muted shadow-paper"
    >
      <span className="relative flex items-center justify-center">
        <Search className="h-6 w-6" aria-hidden="true" />
        <SearchX className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-pill bg-surface text-ink-muted" aria-hidden="true" />
      </span>
    </div>
  )
}

export function EmptyState({
  variant = 'empty',
  illustration = 'generic',
  title,
  description,
  action,
  secondaryAction,
  onClearFilters,
  clearLabel = '清除筛选 · Clear filters',
  className,
}: EmptyStateProps) {
  const isFiltered = variant === 'filtered'

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex min-h-[188px] flex-col items-center justify-center gap-3 rounded-card border border-dashed border-line-strong bg-surface-sunken px-6 py-8 text-center shadow-none',
        className,
      )}
    >
      <div aria-hidden="true" className="flex flex-col items-center">
        {isFiltered ? <FilteredIllustration /> : <Illustration kind={illustration} />}
      </div>

      <div className="space-y-1.5">
        <h3 className="font-serif text-sm font-medium leading-none tracking-tight text-ink text-balance">
          {title}
        </h3>
        {description ? (
          <p className="mx-auto max-w-[60ch] text-xs leading-relaxed text-ink-muted text-balance">
            {description}
          </p>
        ) : null}
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
        {action ? <div className="flex min-h-11 items-center justify-center">{action}</div> : null}
        {isFiltered && onClearFilters ? (
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={onClearFilters}
            className="min-h-11 rounded-control border-line bg-surface px-4 text-sm font-medium"
          >
            {clearLabel}
          </Button>
        ) : null}
        {secondaryAction ? <div className="flex min-h-11 items-center justify-center">{secondaryAction}</div> : null}
      </div>

      {isFiltered && !onClearFilters && !secondaryAction && !action ? (
        <p className="font-mono text-xs text-ink-muted">尝试调整筛选条件或清除筛选后重试。</p>
      ) : null}
    </div>
  )
}

export function EmptyStateSkeleton({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('space-y-2', className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-[72px] animate-pulse rounded-row border border-line bg-surface-sunken motion-safe:animate-pulse"
        />
      ))}
    </div>
  )
}

export function EmptyStateError({
  message,
  onRetry,
  className,
}: {
  message: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        'flex min-h-[88px] flex-wrap items-center justify-between gap-3 rounded-card border border-destructive/20 bg-surface px-4 py-3 text-sm text-ink shadow-paper',
        className,
      )}
    >
      <span className="max-w-[60ch] break-words font-mono text-xs leading-5 text-ink">{message}</span>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="min-h-9 shrink-0 rounded-control"
        >
          重试 · Retry
        </Button>
      ) : null}
    </div>
  )
}
