import { cn } from '@/lib/utils'

export type PricingRowProps = {
  title: string
  description?: string
  price?: string
  period?: string
  badge?: string
  className?: string
}

/**
 * PricingRow — pricing tier / dense enterprise row.
 * Enterprise Black: bg-enterprise-surface, border-enterprise-border, ring-enterprise-indigo, mono tabular-nums.
 */
export function PricingRow({ title, description, price, period, badge, className }: PricingRowProps) {
  const baseClasses = cn(
    'group flex w-full items-center justify-between gap-4 bg-enterprise-surface px-4 py-3 text-left shadow-none',
    'border-b border-enterprise-border last:border-b-0',
    'transition-colors duration-fast motion-reduce:transition-none',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset',
    className,
  )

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
        </span>
        {description ? (
          <span className="mt-0.5 block truncate text-xs leading-4 text-enterprise-muted">{description}</span>
        ) : null}
      </span>
      {priceBlock}
    </>
  )

  return <div className={baseClasses}>{content}</div>
}
