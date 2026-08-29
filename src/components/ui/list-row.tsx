import * as React from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { shortId, copyText, formatRelativeTime } from '@/lib/unwrap'
import { Badge, stateBadge } from '@/components/ui/badge'
import { IconButton } from '@/components/ui/icon-button'
import { Copy, Check, ChevronDown, ChevronUp } from '@/components/ui/icon'
import { Button } from '@/components/ui/button'

// Shared row — entire row clickable + keyboard (Enter/Space), hover/focus feedback,
// primary vs secondary layering, short ID + copy + tooltip, expand for secondary fields,
// screen reader aria-label with primary info.

type ListRowProps = {
  id: string
  title: string
  badgeLabel?: string
  badgeVariant?: React.ComponentProps<typeof Badge>['variant']
  primarySpec?: React.ReactNode
  createdAt?: unknown
  description?: string
  expandContent?: React.ReactNode
  href?: string
  onSelect?: () => void
  action?: React.ReactNode
  ariaLabel?: string
  defaultExpanded?: boolean
  className?: string
  titleHref?: string
}

export function ListRow({
  id,
  title,
  badgeLabel,
  badgeVariant,
  primarySpec,
  createdAt,
  description,
  expandContent,
  href,
  onSelect,
  action,
  ariaLabel,
  defaultExpanded = false,
  className,
}: ListRowProps) {
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState(defaultExpanded)

  const fullId = String(id ?? '')
  const short = shortId(fullId, 8)
  const { label: relativeLabel, title: relativeTitle } = formatRelativeTime(createdAt)

  const handleCopy = async (e?: React.MouseEvent) => {
    e?.stopPropagation()
    const ok = await copyText(fullId)
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    }
  }

  const handleSelect = () => {
    if (onSelect) onSelect()
    else if (href) navigate(href)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      handleSelect()
    }
  }

  const badgeNode = badgeLabel ? (
    <Badge variant={(badgeVariant ?? stateBadge(badgeLabel)) as never}>{badgeLabel}</Badge>
  ) : null

  const aria = ariaLabel ?? `${title}${badgeLabel ? ` ${badgeLabel}` : ''}${typeof primarySpec === 'string' ? ` ${primarySpec}` : ''}`

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={aria}
      onClick={handleSelect}
      onKeyDown={handleKeyDown}
      className={cn(
        'group flex items-center gap-4 rounded-row border border-line bg-surface p-4 text-left transition-colors hover:bg-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2',
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-medium text-sm text-ink">{title}</span>
          {badgeNode}
          {primarySpec != null && primarySpec !== '' ? (
            <span className="font-mono text-xs text-ink-muted">{primarySpec}</span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1 font-mono text-xs text-ink-muted">
          <span className="truncate" title={fullId}>
            {short}
          </span>
          <span aria-hidden="true">·</span>
          <span title={relativeTitle}>{relativeLabel}</span>
          <IconButton
            aria-label={copied ? 'Copied' : `Copy ${fullId}`}
            title={fullId}
            size="sm"
            variant="ghost"
            className="h-6 w-6 shrink-0"
            onClick={(e) => {
              e.stopPropagation()
              void handleCopy(e)
            }}
          >
            {copied ? <Check className="h-3 w-3 text-sage" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
          </IconButton>
        </div>
        {description ? <p className="line-clamp-2 text-xs leading-5 text-ink-muted">{description}</p> : null}
        {expandContent && expanded ? (
          <div className="mt-2 border-t border-line pt-2 text-xs leading-5 text-ink-muted" onClick={(e) => e.stopPropagation()}>
            {expandContent}
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {expandContent ? (
          <IconButton
            aria-label={expanded ? 'Collapse details' : 'Expand details'}
            aria-expanded={expanded}
            size="sm"
            variant="ghost"
            className="h-7 w-7 shrink-0"
            onClick={(e) => {
              e.stopPropagation()
              setExpanded((v) => !v)
            }}
          >
            {expanded ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
          </IconButton>
        ) : null}
        {action ? <span onClick={(e) => e.stopPropagation()}>{action}</span> : null}
      </div>
    </div>
  )
}

export function ListSkeleton({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('space-y-2', className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-[72px] animate-pulse rounded-row border border-line bg-surface-sunken"
        />
      ))}
    </div>
  )
}

export function ListEmpty({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="rounded-card border border-dashed border-line-strong bg-surface-sunken p-6 text-center">
      <p className="font-serif text-sm font-medium text-ink">{title}</p>
      {description ? <p className="mx-auto mt-1 max-w-[60ch] text-xs leading-relaxed text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function ListError({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-3 rounded-row border border-destructive bg-surface p-3 text-sm text-ink"
    >
      <span className="font-mono text-xs text-ink">{message}</span>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  )
}
