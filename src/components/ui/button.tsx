import * as React from 'react'
import { cn } from '@/lib/utils'

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive'
  size?: 'sm' | 'default' | 'lg' | 'icon'
}

const variants: Record<string, string> = {
  default: 'bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-50',
  secondary: 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200',
  outline: 'border border-zinc-200 bg-white hover:bg-zinc-50',
  ghost: 'hover:bg-zinc-100',
  destructive: 'bg-red-600 text-white hover:bg-red-700',
}
const sizes: Record<string, string> = {
  sm: 'h-8 px-3 text-xs',
  default: 'h-9 px-4 py-2 text-sm',
  lg: 'h-10 px-8 text-sm',
  icon: 'h-9 w-9',
}

export function Button({ className, variant = 'default', size = 'default', ...props }: ButtonProps) {
  return <button className={cn('inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 disabled:pointer-events-none', variants[variant], sizes[size], className)} {...props} />
}
