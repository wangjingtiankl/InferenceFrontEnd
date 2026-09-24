import * as React from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { shortId, copyText, formatRelativeTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { IconButton } from '@/components/ui/icon-button'
import { Copy, Check, ChevronDown, ChevronUp } from '@/components/ui/icon'
import { Button } from '@/components/ui/button'
import { EmptyState as EmptyStateBase, type EmptyStateIllustrationKind, type EmptyStateVariant } from '@/components/ui/empty-state'

// Shared row — entire row clickable + keyboard (Enter/Space), hover/focus feedback,
// primary vs secondary layering, short ID + copy + tooltip, expand for secondary fields,
// screen reader aria-label with primary info.

type ListRowProps = {
  id: string
  title: string
  badgeLabel?: string
  stateDomain?: 'deployment' | 'training'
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
  /** 标题用等宽 — 部署名这类 API 标识符按 mono 渲染（与 CopyableId 同一约定） */
  titleMono?: boolean
}

export function ListRow({
  id,
  title,
  badgeLabel,
  stateDomain,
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
  titleMono = false,
}: ListRowProps) {
  const { t } = useTranslation()
  const locale = useLocale((s) => s.locale)
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState(defaultExpanded)

  const fullId = String(id ?? '')
  const short = shortId(fullId, 8)
  const { label: relativeLabel, title: relativeTitle } = formatRelativeTimeLocale(createdAt, locale)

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
    (() => {
      const human = humanStateLabel(badgeLabel, { t, domain: stateDomain })
      // 单一本地化徽章 — 不再并排重复文字标签与 10px 微字 hint（排障入口在详情页/展开区）
      return (
        <Badge
          key={badgeLabel}
          variant={(badgeVariant ?? stateBadge(badgeLabel))}
          title={human.hint ? `${human.label} · ${human.hint}` : human.label}
          className="motion-status font-mono text-xs leading-none"
        >
          {human.label}
        </Badge>
      )
    })()
  ) : null

  const badgeA11yLabel = badgeLabel ? humanStateLabel(badgeLabel, { t, domain: stateDomain }).label : ''
  const aria = ariaLabel ?? `${title}${badgeA11yLabel ? ` ${badgeA11yLabel}` : ''}${typeof primarySpec === 'string' ? ` ${primarySpec}` : ''}`

  const isClickable = Boolean(href || onSelect)
  return (
    <div
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      aria-label={isClickable ? aria : undefined}
      onClick={isClickable ? handleSelect : undefined}
      onKeyDown={isClickable ? handleKeyDown : undefined}
      className={cn(
        'group flex items-center gap-4 rounded-none border border-enterprise-border bg-enterprise-surface p-4 text-left motion-transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none',
        isClickable
          ? 'cursor-pointer hover:bg-enterprise-raised hover:border-enterprise-border-strong'
          : 'cursor-default',
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('truncate text-sm font-semibold tracking-tight text-enterprise-text', titleMono && 'font-mono')}>{title}</span>
          {badgeNode}
          {primarySpec != null && primarySpec !== '' ? (
            <span className="font-mono text-xs text-enterprise-muted">{primarySpec}</span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1 font-mono text-xs text-enterprise-muted">
          <span className="truncate" title={fullId}>
            {short}
          </span>
          <span aria-hidden="true">·</span>
          <span title={relativeTitle}>{relativeLabel}</span>
          <IconButton
            aria-label={copied ? t('common.copied') : t('common.copyId', { id: fullId })}
            title={fullId}
            size="sm"
            variant="ghost"
            className="h-8 w-8 shrink-0"
            onClick={(e) => {
              e.stopPropagation()
              void handleCopy(e)
            }}
          >
            {copied ? <Check className="motion-status h-3 w-3 text-enterprise-success" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
          </IconButton>
        </div>
        {description ? <p className="line-clamp-2 text-xs leading-5 text-enterprise-muted">{description}</p> : null}
        {expandContent && expanded ? (
          <div className="mt-2 border-t border-enterprise-border pt-2 font-mono text-xs leading-5 text-enterprise-muted" onClick={(e) => e.stopPropagation()}>
            {expandContent}
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {expandContent ? (
          <IconButton
            aria-label={expanded ? t('common.collapseDetails') : t('common.expandDetails')}
            aria-expanded={expanded}
            size="sm"
            variant="ghost"
            className="h-8 w-8 shrink-0"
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
  const { t } = useTranslation()
  return (
    <div className={cn('space-y-2', className)} aria-busy="true" aria-label={t('common.loading')}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-[72px] motion-safe:animate-pulse motion-reduce:animate-none rounded-none border border-enterprise-border bg-enterprise-border"
        />
      ))}
    </div>
  )
}

export function ListEmpty({
  title,
  description,
  action,
  variant,
  illustration,
  onClearFilters,
  clearLabel,
  secondaryAction,
  className,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  variant?: EmptyStateVariant
  illustration?: EmptyStateIllustrationKind
  onClearFilters?: () => void
  clearLabel?: string
  secondaryAction?: React.ReactNode
  className?: string
}) {
  return (
    <EmptyStateBase
      title={title}
      description={description}
      action={action}
      variant={variant ?? 'empty'}
      illustration={illustration ?? 'generic'}
      onClearFilters={onClearFilters}
      clearLabel={clearLabel}
      secondaryAction={secondaryAction}
      className={className}
    />
  )
}

export function ListError({
  message,
  onRetry,
  className,
}: {
  message: string
  onRetry?: () => void
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        'flex min-h-[88px] flex-wrap items-center justify-between gap-3 rounded-none border border-enterprise-danger/20 bg-enterprise-danger/10 px-4 py-3 text-sm shadow-none motion-reduce:transition-none',
        className,
      )}
    >
      <span className="max-w-[60ch] break-words text-xs leading-5 text-enterprise-danger">{message}</span>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="min-h-9 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none"
        >
          {t('common.retry')}
        </Button>
      ) : null}
    </div>
  )
}

// Re-export unified empty state for direct use
export { EmptyStateBase as EmptyState }
export type { EmptyStateVariant, EmptyStateIllustrationKind }
