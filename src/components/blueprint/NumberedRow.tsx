import * as React from 'react'
import { Loader2 } from '@/components/ui/icon'
import { cn } from '@/lib/utils'

export type NumberedRowProps = {
  num: string | number
  title: string
  description?: string
  href?: string
  loading?: boolean
  disabled?: boolean
  className?: string
  onClick?: React.MouseEventHandler<HTMLElement>
  id?: string
  children?: React.ReactNode
}

/**
 * NumberedRow — mono numeral 01 tabular-nums + title/desc, hover/focus states.
 * Renders as <a> when href, <button> when onClick, otherwise <div>.
 * Handles default / hover / focus-visible (ring-[#6366F1]) / disabled / loading
 * and prefers-reduced-motion (crossfade/instant via motion-reduce).
 * Enterprise Black: bg-[#111113] border-[#222225] hover:bg-[#0a0a0a] ring indigo.
 */
export function NumberedRow({
  num,
  title,
  description,
  href,
  loading = false,
  disabled = false,
  className,
  onClick,
  id,
  children,
}: NumberedRowProps) {
  const isDisabled = disabled || loading
  const isInteractive = Boolean(href || onClick) && !isDisabled

  const baseClasses = cn(
    'group flex w-full items-center gap-4 bg-[#111113] px-4 py-3 text-left shadow-none',
    'border-b border-[#222225] last:border-b-0',
    // motion: crossfade colors only, instant when reduced
    'transition-colors duration-fast motion-reduce:transition-none',
    isInteractive
      ? 'hover:bg-enterprise-raised hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset cursor-pointer'
      : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset',
    isDisabled ? 'pointer-events-none opacity-50 cursor-not-allowed' : null,
    loading ? 'cursor-wait' : null,
    className,
  )

  const content = (
    <>
      <span
        className="shrink-0 font-mono text-xs tabular-nums tracking-wide text-[#A1A1AA]"
        aria-hidden="true"
      >
        {typeof num === 'number' ? String(num).padStart(2, '0') : num}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-[#FAFAFA] group-hover:text-[#FAFAFA] motion-reduce:transition-none">
          {title}
        </span>
        {description ? (
          <span className="mt-0.5 block truncate text-xs leading-4 text-[#A1A1AA]">{description}</span>
        ) : null}
        {children ? <span className="mt-1 block text-xs text-[#A1A1AA]">{children}</span> : null}
      </span>
      {loading ? (
        <Loader2
          className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA] motion-safe:animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : null}
      {isInteractive && !loading ? (
        <span
          aria-hidden="true"
          className="hidden shrink-0 font-mono text-xs text-[#71717a] group-hover:text-[#FAFAFA] sm:block motion-safe:transition-colors motion-reduce:transition-none"
        >
          →
        </span>
      ) : null}
    </>
  )

  if (href && !isDisabled) {
    return (
      <a
        id={id}
        href={href}
        onClick={onClick as unknown as React.MouseEventHandler<HTMLAnchorElement>}
        className={baseClasses}
        aria-busy={loading || undefined}
        aria-disabled={isDisabled || undefined}
      >
        {content}
      </a>
    )
  }

  if (onClick) {
    return (
      <button
        id={id}
        type="button"
        onClick={onClick as React.MouseEventHandler<HTMLButtonElement>}
        disabled={isDisabled}
        className={baseClasses}
        aria-busy={loading || undefined}
        aria-disabled={isDisabled || undefined}
      >
        {content}
      </button>
    )
  }

  return (
    <div
      id={id}
      className={baseClasses}
      aria-busy={loading || undefined}
      aria-disabled={isDisabled || undefined}
    >
      {content}
    </div>
  )
}
