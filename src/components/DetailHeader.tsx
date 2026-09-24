import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { CopyableId } from '@/components/CopyableId'
import { ChevronLeft } from '@/components/ui/icon'

type DetailHeaderProps = {
  /** small mono line above the title (e.g. resource-kind label) */
  eyebrow?: string
  title: string
  /** render the title in mono — for API identifiers like job/deployment ids */
  titleMono?: boolean
  badge?: ReactNode
  /** when set, renders CopyableId next to the title */
  id?: string
  actions?: ReactNode
  /** back-link target; the only back entry point on detail pages */
  backTo?: string
  backLabel?: string
  className?: string
}

/**
 * Unified detail-page header: optional back pill + eyebrow + PageHeader-style
 * h1 + badge + CopyableId + right-aligned actions.
 */
export function DetailHeader({
  eyebrow,
  title,
  titleMono = false,
  badge,
  id,
  actions,
  backTo,
  backLabel,
  className,
}: DetailHeaderProps) {
  const { t } = useTranslation()
  const resolvedBackLabel = backLabel ?? t('common.back')

  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      {backTo ? (
        <Link
          to={backTo}
          aria-label={resolvedBackLabel}
          className="inline-flex h-11 min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-enterprise-border bg-enterprise-surface px-3 text-sm font-medium tabular-nums text-enterprise-muted hover:border-enterprise-dim hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          {resolvedBackLabel}
        </Link>
      ) : null}
      <div className="min-w-0 flex-1 space-y-1">
        {eyebrow ? <p className="font-mono text-xs text-enterprise-muted">{eyebrow}</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          <h1
            className={cn(
              titleMono ? 'font-mono' : 'font-serif',
              'text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-enterprise-text text-balance',
            )}
          >
            {title}
          </h1>
          {badge}
          {id ? <CopyableId id={id} /> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}
