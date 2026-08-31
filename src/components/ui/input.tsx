import * as React from 'react'
import { cn } from '@/lib/utils'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        'flex h-10 w-full rounded-control border border-[#222225] bg-[#111113] px-3 py-2 font-mono text-xs text-[#FAFAFA] placeholder:text-[#71717a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:border-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] disabled:opacity-50 motion-reduce:transition-none',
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
        'flex min-h-[80px] w-full rounded-control border border-[#222225] bg-[#111113] px-3 py-2 font-mono text-xs text-[#FAFAFA] placeholder:text-[#71717a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:border-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] disabled:opacity-50 motion-reduce:transition-none',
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
        'flex h-10 w-full rounded-control border border-[#222225] bg-[#111113] px-3 py-2 font-mono text-xs text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:border-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000] disabled:opacity-50 motion-reduce:transition-none',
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
  <label className={cn('font-mono text-xs font-medium tracking-tight text-[#A1A1AA]', className)} {...props} />
)
