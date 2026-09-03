import * as React from 'react'
import { Loader2 } from '@/components/ui/icon'
import { cn } from '@/lib/utils'

export type PricingRowProps = {
  title: string
  description?: string
  price?: string
  period?: string
  badge?: string
  features?: string[]
  actionLabel?: string
  onAction?: () => void
  href?: string
  onClick?: React.MouseEventHandler<HTMLElement>
  loading?: boolean
  disabled?: boolean
  highlighted?: boolean
  className?: string
  id?: string
}

/**
 * PricingRow — hover row for pricing tiers / dense enterprise rows.
 * Enterprise Black: bg-enterprise-surface, border-enterprise-border, hover:bg-enterprise-raised, ring-enterprise-indigo, mono tabular-nums.
 */
export function PricingRow({
  title,
  description,
  price,
  period,
  badge,
  features,
  actionLabel,
  onAction,
  href,
  onClick,
  loading = false,
  disabled = false,
  highlighted = false,
  className,
  id,
}: PricingRowProps) {
  const isDisabled = disabled || loading
  const isInteractive = Boolean(href || onClick || onAction) && !isDisabled

  const baseClasses = cn(
    'group flex w-full items-center justify-between gap-4 bg-enterprise-surface px-4 py-3 text-left shadow-none',
    'border-b border-enterprise-border last:border-b-0',
    'transition-colors duration-fast motion-reduce:transition-none',
    highlighted ? 'bg-enterprise-raised' : null,
    isInteractive
      ? 'hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset cursor-pointer'
      : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset',
    isDisabled ? 'pointer-events-none opacity-50 cursor-not-allowed' : null,
    loading ? 'cursor-wait' : null,
    className,
  )

  const handleAction: React.MouseEventHandler<HTMLElement> = (e) => {
    if (isDisabled) return
    e.stopPropagation()
    onAction?.()
  }

  const priceBlock = price ? (
    <span className="shrink-0 text-right">
      <span className="block font-mono text-sm font-medium tabular-nums text-enterprise-text">{price}</span>
      {period ? (
        <span className="block font-mono text-xs tabular-nums text-enterprise-muted">{period}</span>
      ) : null}
    </span>
  ) : null

  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-enterprise-text">{title}</span>
          {badge ? (
            <span className="shrink-0 rounded-full border border-enterprise-border bg-enterprise-surface px-2 py-0.5 font-mono text-xs tabular-nums text-enterprise-muted">
              {badge}
            </span>
          ) : null}
          {highlighted ? (
            <span className="shrink-0 rounded-full bg-enterprise-indigo px-2 py-0.5 font-mono text-xs text-white">
              •
            </span>
          ) : null}
        </span>
        {description ? (
          <span className="mt-0.5 block truncate text-xs leading-4 text-enterprise-muted">{description}</span>
        ) : null}
        {features && features.length ? (
          <span className="mt-1 flex flex-wrap gap-1.5">
            {features.map((f) => (
              <span
                key={f}
                className="rounded-full border border-enterprise-border bg-enterprise-surface px-2 py-0.5 font-mono text-xs tabular-nums text-enterprise-subtle"
              >
                {f}
              </span>
            ))}
          </span>
        ) : null}
      </span>
      {priceBlock}
      {loading ? (
        <Loader2
          className="h-3.5 w-3.5 shrink-0 text-enterprise-muted motion-safe:animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : actionLabel && onAction ? (
        <button
          type="button"
          onClick={handleAction}
          disabled={isDisabled}
          className={cn(
            'shrink-0 rounded-full border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs font-medium tabular-nums text-enterprise-text',
            'transition-colors duration-fast motion-reduce:transition-none',
            'hover:bg-enterprise-raised hover:border-enterprise-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-0 focus-visible:ring-offset-enterprise-bg',
            isDisabled ? 'opacity-50 pointer-events-none' : null,
          )}
        >
          {actionLabel}
        </button>
      ) : null}
    </>
  )

  if (href && !isDisabled) {
    return (
      <a
        id={id}
        href={href}
        onClick={onClick as unknown as React.MouseEventHandler<HTMLAnchorElement>}
        className={baseClasses}
        aria-busy={loading || undefined}
        aria-disabled={isDisabled || undefined}
      >
        {content}
      </a>
    )
  }

  if (onClick) {
    return (
      <button
        id={id}
        type="button"
        onClick={onClick as React.MouseEventHandler<HTMLButtonElement>}
        disabled={isDisabled}
        className={baseClasses}
        aria-busy={loading || undefined}
        aria-disabled={isDisabled || undefined}
      >
        {content}
      </button>
    )
  }

  return (
    <div
      id={id}
      className={baseClasses}
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      aria-busy={loading || undefined}
      aria-disabled={isDisabled || undefined}
      onClick={isInteractive ? (onClick as unknown as React.MouseEventHandler<HTMLDivElement>) : undefined}
      onKeyDown={
        isInteractive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                const handler = (onClick ?? onAction) as unknown as (ev: React.KeyboardEvent) => void
                handler?.(e as unknown as React.KeyboardEvent)
              }
            }
          : undefined
      }
    >
      {content}
    </div>
  )
}
