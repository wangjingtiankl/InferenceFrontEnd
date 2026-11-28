import * as React from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export type NumberedRowProps = {
  num: string | number
  title: string
  description?: string
  href?: string
  className?: string
  children?: React.ReactNode
}


const CHILD_CONTROL_ELEVATION =
  '[&_a]:relative [&_button]:relative [&_input]:relative [&_select]:relative [&_textarea]:relative [&_summary]:relative [&_[role=button]]:relative [&_[role=link]]:relative'

export function NumberedRow({
  num,
  title,
  description,
  href,
  className,
  children,
}: NumberedRowProps) {
  const isInteractive = Boolean(href)

  const baseClasses = cn(
    'group flex w-full items-center gap-4 bg-enterprise-surface px-4 py-3 text-left shadow-none',
    'border-b border-enterprise-border last:border-b-0',
    'transition-colors duration-fast motion-reduce:transition-none',
    isInteractive
      ? 'hover:bg-enterprise-raised hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset cursor-pointer'
      : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset',
    className,
  )

  const titleClasses =
    'block truncate text-sm font-medium text-enterprise-text group-hover:text-enterprise-text motion-reduce:transition-none'

  const body = (titleNode: React.ReactNode, elevateChildControls = false) => (
    <>
      <span
        className="shrink-0 font-mono text-xs tabular-nums tracking-wide text-enterprise-subtle"
        aria-hidden="true"
      >
        {typeof num === 'number' ? String(num).padStart(2, '0') : num}
      </span>
      <span className="min-w-0 flex-1">
        {titleNode}
        {description ? (
          <span className="mt-0.5 block truncate text-xs leading-4 text-enterprise-muted">{description}</span>
        ) : null}
        {children ? (
          <span className={cn('mt-1 block text-xs text-enterprise-muted', elevateChildControls && CHILD_CONTROL_ELEVATION)}>{children}</span>
        ) : null}
      </span>
      {isInteractive ? (
        <span
          aria-hidden="true"
          className="hidden shrink-0 font-mono text-xs text-enterprise-subtle group-hover:text-enterprise-text sm:block motion-safe:transition-colors motion-reduce:transition-none"
        >
          ›
        </span>
      ) : null}
    </>
  )

  if (href) {
    const stretchOverlay = (
      <span
        aria-hidden="true"
        className="absolute inset-0 group-focus-visible/link:ring-2 group-focus-visible/link:ring-inset group-focus-visible/link:ring-enterprise-indigo"
      />
    )
    const titleLink = href.startsWith('/') ? (
      <Link
        to={href}
        className={cn(titleClasses, 'group/link focus-visible:outline-none')}
      >
        {title}
        {stretchOverlay}
      </Link>
    ) : (
      <a
        href={href}
        className={cn(titleClasses, 'group/link focus-visible:outline-none')}
      >
        {title}
        {stretchOverlay}
      </a>
    )
    return (
      <div className={cn(baseClasses, 'relative')}>{body(titleLink, true)}</div>
    )
  }

  return <div className={baseClasses}>{body(<span className={titleClasses}>{title}</span>)}</div>
}
