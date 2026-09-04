import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

type PageHeaderBaseProps = {
  enTitle?: string
  titleParams?: Record<string, unknown>
  description?: React.ReactNode
  descriptionKey?: string
  descriptionParams?: Record<string, unknown>
  actions?: React.ReactNode
  className?: string
}

type PageHeaderProps = PageHeaderBaseProps &
  (
    | { title: string; titleKey?: never }
    | { titleKey: string; title?: never }
  )

function renderDescription(desc: React.ReactNode): React.ReactNode {
  if (typeof desc !== 'string' || !desc.includes('·')) return desc
  const parts = desc.split('·')
  return parts.flatMap((part, i) =>
    i === parts.length - 1 ? [part] : [part, <span key={i} aria-hidden="true">·</span>],
  )
}

export function PageHeader({
  title,
  enTitle,
  titleKey,
  titleParams,
  description,
  descriptionKey,
  descriptionParams,
  actions,
  className,
}: PageHeaderProps) {
  const { t } = useTranslation()
  const resolvedTitle = titleKey ? (t(titleKey, titleParams as never) as string) : title!
  const resolvedEnTitle = enTitle
  const resolvedDescription = descriptionKey ? (t(descriptionKey, descriptionParams as never) as string) : description

  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-4', className)}>
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-serif text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-enterprise-text text-balance">
            {resolvedTitle}
          </h1>
          {resolvedEnTitle ? (
            <span lang="en" className="font-mono text-xs tracking-wide text-enterprise-muted">
              {resolvedEnTitle}
            </span>
          ) : null}
        </div>
        {resolvedDescription ? (
          <div className="max-w-[65ch] font-mono text-sm leading-6 text-enterprise-muted">
            {renderDescription(resolvedDescription as React.ReactNode)}
          </div>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}
