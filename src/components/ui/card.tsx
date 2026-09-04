import * as React from 'react'
import { cn } from '@/lib/utils'

type CardVariant = 'primary' | 'result' | 'reference'

// Enterprise Black — Landing philosophy: sharp 0 radius, hairline #222225, no shadow
const variantClasses: Record<CardVariant, string> = {
  primary: 'bg-enterprise-surface border border-enterprise-border shadow-none',
  result: 'bg-enterprise-surface border border-enterprise-border shadow-none',
  reference: 'bg-enterprise-bg border border-dashed border-enterprise-border-strong shadow-none',
}

export function Card({
  className,
  variant = 'result',
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: CardVariant }) {
  return <div className={cn('rounded-none', variantClasses[variant], className)} {...props} />
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col space-y-1.5 p-6', className)} {...props} />
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('font-mono text-sm font-semibold leading-none tracking-tight text-enterprise-text', className)} {...props} />
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('font-mono text-sm leading-6 text-enterprise-muted', className)} {...props} />
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-6 pt-0', className)} {...props} />
}


