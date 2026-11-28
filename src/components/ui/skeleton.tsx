import * as React from 'react'
import { cn } from '@/lib/utils'

export type SkeletonVariant = 'pulse' | 'shimmer'

export function Skeleton({
  variant = 'pulse',
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: SkeletonVariant }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-none',
        variant === 'shimmer' ? 'skeleton-shimmer' : 'bg-enterprise-border motion-safe:animate-pulse motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  )
}
