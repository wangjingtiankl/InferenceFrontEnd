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

/**
 * DetailList — <dl> 描述列表，详情页统一词汇。
 * 桌面（sm+）label 左 / value 右两列；移动端 label 上 / value 下堆叠。
 * label 列 6–10rem 自适应，value min-w-0 允许截断/换行（长 ID 用 <CopyableId> 作 value）。
 */
export function DetailList({ items, className }: DetailListProps) {
  return (
    <dl className={cn('divide-y divide-enterprise-border', className)}>
      {items.map((item, i) => (
        <div
          key={item.key ?? i}
          className="grid grid-cols-1 gap-0.5 py-3 sm:grid-cols-[minmax(6rem,10rem)_minmax(0,1fr)] sm:gap-4 sm:py-2.5"
        >
          <dt className="font-mono text-xs text-enterprise-muted">{item.label}</dt>
          <dd className="min-w-0 break-words font-mono text-xs text-enterprise-text">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
