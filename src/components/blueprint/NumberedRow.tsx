import * as React from 'react'
import { Link } from 'react-router-dom'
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
 * Renders as <button> when onClick, otherwise <div>. With href the row stays a
 * <div> and the title becomes the real anchor — react-router <Link> for internal
 * paths, <a> for external — stretched over the row via an inset-0 overlay
 * (positioned relative on the row). The children band stays static (below the
 * overlay, so every non-control pixel — gaps, blank space — still navigates);
 * only interactive descendants (a/button/input/select/textarea/summary,
 * [role=button|link]) are individually elevated via `relative` so they receive
 * their own clicks. Nested controls are siblings of the row link, never
 * descendants (no interactive-inside-interactive DOM).
 * Handles default / hover / focus-visible (ring-enterprise-indigo) / disabled / loading
 * and prefers-reduced-motion (crossfade/instant via motion-reduce).
 * Enterprise Black: bg-enterprise-surface border-enterprise-border hover:bg-enterprise-raised ring indigo.
 */

// Controls inside a linked row's children must paint above the stretched-link
// overlay to be clickable — `relative` lifts them into the positioned layer
// (later in DOM order than the overlay ⇒ on top). The wrapper stays
// unpositioned so non-control pixels fall through to the row link.
const CHILD_CONTROL_ELEVATION =
  '[&_a]:relative [&_button]:relative [&_input]:relative [&_select]:relative [&_textarea]:relative [&_summary]:relative [&_[role=button]]:relative [&_[role=link]]:relative'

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
    'group flex w-full items-center gap-4 bg-enterprise-surface px-4 py-3 text-left shadow-none',
    'border-b border-enterprise-border last:border-b-0',
    // motion: crossfade colors only, instant when reduced
    'transition-colors duration-fast motion-reduce:transition-none',
    isInteractive
      ? 'hover:bg-enterprise-raised hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset cursor-pointer'
      : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset',
    isDisabled ? 'pointer-events-none opacity-50 cursor-not-allowed' : null,
    loading ? 'cursor-wait' : null,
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
      {loading ? (
        <Loader2
          className="h-3.5 w-3.5 shrink-0 text-enterprise-muted motion-safe:animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : null}
      {isInteractive && !loading ? (
        <span
          aria-hidden="true"
          className="hidden shrink-0 font-mono text-xs text-enterprise-subtle group-hover:text-enterprise-text sm:block motion-safe:transition-colors motion-reduce:transition-none"
        >
          ›
        </span>
      ) : null}
    </>
  )

  if (href && !isDisabled) {
    // Stretched link: title anchor is the row's real link; its aria-hidden
    // overlay spans the whole row (row is `relative`), so the full row is
    // clickable without wrapping children — nested controls stay valid DOM.
    // Focus ring lands on the overlay (inset ring == row outline).
    const stretchOverlay = (
      <span
        aria-hidden="true"
        className="absolute inset-0 group-focus-visible/link:ring-2 group-focus-visible/link:ring-inset group-focus-visible/link:ring-enterprise-indigo"
      />
    )
    const titleLink = href.startsWith('/') ? (
      <Link
        to={href}
        onClick={onClick as React.MouseEventHandler<HTMLAnchorElement>}
        className={cn(titleClasses, 'group/link focus-visible:outline-none')}
      >
        {title}
        {stretchOverlay}
      </Link>
    ) : (
      <a
        href={href}
        onClick={onClick as React.MouseEventHandler<HTMLAnchorElement>}
        className={cn(titleClasses, 'group/link focus-visible:outline-none')}
      >
        {title}
        {stretchOverlay}
      </a>
    )
    return (
      <div
        id={id}
        className={cn(baseClasses, 'relative')}
        aria-busy={loading || undefined}
        aria-disabled={isDisabled || undefined}
      >
        {body(titleLink, true)}
      </div>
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
        {body(<span className={titleClasses}>{title}</span>)}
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
      {body(<span className={titleClasses}>{title}</span>)}
    </div>
  )
}
