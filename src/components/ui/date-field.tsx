import * as React from 'react'
import { CalendarDays } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type DateFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  pickerLabel: string
  className?: string
  inputClassName?: string
}

export function DateField({ pickerLabel, className, inputClassName, disabled, ...props }: DateFieldProps) {
  const ref = React.useRef<HTMLInputElement>(null)

  function openPicker() {
    const el = ref.current
    if (!el) return
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker()
      } catch {
        el.focus()
      }
      return
    }
    el.focus()
  }

  return (
    <span className={cn('relative block', className)}>
      <Input
        ref={ref}
        type="date"
        disabled={disabled}
        className={cn('pr-9 [&::-webkit-calendar-picker-indicator]:hidden', inputClassName)}
        {...props}
      />
      <button
        type="button"
        aria-label={pickerLabel}
        disabled={disabled}
        onClick={openPicker}
        className="absolute right-0.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-enterprise-muted hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo disabled:opacity-50 motion-reduce:transition-none"
      >
        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </span>
  )
}
