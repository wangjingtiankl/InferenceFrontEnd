import * as React from 'react'
import { cn } from '@/lib/utils'

type CardVariant = 'primary' | 'result' | 'reference'

// Legacy paper card chrome contracted to blueprint tokens — shadow-paper removed, use BlueprintShell/Grid for new surfaces
const variantClasses: Record<CardVariant, string> = {
  primary: 'bg-surface-blueprint border border-blueprint shadow-none',
  result: 'bg-surface-blueprint border border-blueprint shadow-none',
  reference: 'bg-surface-blueprint border border-dashed border-line-strong shadow-none',
}

export function Card({
  className,
  variant = 'result',
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: CardVariant }) {
  return <div className={cn('rounded-card', variantClasses[variant], className)} {...props} />
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col space-y-1.5 p-6', className)} {...props} />
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('font-serif text-lg font-bold leading-none tracking-tight text-ink', className)} {...props} />
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-sm leading-5 text-ink-muted', className)} {...props} />
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-6 pt-0', className)} {...props} />
}


