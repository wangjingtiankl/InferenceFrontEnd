import * as React from 'react'
import { cn } from '@/lib/utils'

const controlText = '[font-size:1rem] sm:text-sm leading-6 text-enterprise-text'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        `flex h-[var(--control-h)] w-full rounded-control border border-enterprise-border bg-enterprise-surface px-3 py-1 ${controlText} placeholder:text-enterprise-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:border-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg disabled:opacity-50 motion-reduce:transition-none`,
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
)
Input.displayName = 'Input'

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      className={cn(
        `flex min-h-[80px] w-full rounded-control border border-enterprise-border bg-enterprise-surface px-3 py-2 ${controlText} placeholder:text-enterprise-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:border-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg disabled:opacity-50 motion-reduce:transition-none`,
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
)
Textarea.displayName = 'Textarea'

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      className={cn(
        `flex h-[var(--control-h)] w-full rounded-control border border-enterprise-border bg-enterprise-surface pl-3 pr-8 py-1 ${controlText} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:border-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg disabled:opacity-50 motion-reduce:transition-none`,
        className,
      )}
      ref={ref}
      {...props}
    >
      {children}
    </select>
  ),
)
Select.displayName = 'Select'

export const Label = ({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn('text-sm font-medium tracking-tight text-enterprise-muted', className)} {...props} />
)
