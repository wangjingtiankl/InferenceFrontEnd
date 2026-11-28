import * as React from 'react'
import { cn } from '@/lib/utils'

export type DetailItem = {
  key?: string
  label: React.ReactNode
  value: React.ReactNode
}

export type DetailListProps = {
  items: DetailItem[]
  className?: string
}

export function DetailList({ items, className }: DetailListProps) {
  return (
    <dl className={cn('divide-y divide-enterprise-border', className)}>
      {items.map((item, i) => (
        <div
          key={item.key ?? i}
          className="grid grid-cols-1 gap-0.5 py-3 sm:grid-cols-[minmax(6rem,10rem)_minmax(0,1fr)] sm:gap-4 sm:py-2.5"
        >
          <dt className="text-xs text-enterprise-muted">{item.label}</dt>
          <dd className="min-w-0 break-words font-mono text-xs text-enterprise-text">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
