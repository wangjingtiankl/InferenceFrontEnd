import * as React from 'react'
import { cn } from '@/lib/utils'

type CardVariant = 'primary' | 'result' | 'reference'

// Enterprise Black — Landing philosophy: sharp 0 radius, hairline #222225, no shadow
const variantClasses: Record<CardVariant, string> = {
  primary: 'bg-[#111113] border border-[#222225] shadow-none',
  result: 'bg-[#111113] border border-[#222225] shadow-none',
  reference: 'bg-[#000] border border-dashed border-[#2a2a2e] shadow-none',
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
  return <h3 className={cn('font-mono text-sm font-semibold leading-none tracking-tight text-[#FAFAFA]', className)} {...props} />
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('font-mono text-xs leading-5 text-[#A1A1AA]', className)} {...props} />
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-6 pt-0', className)} {...props} />
}


