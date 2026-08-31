import { cn } from '@/lib/utils'

type PageHeaderProps = {
  title: string
  enTitle?: string
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}

function renderDescription(desc: React.ReactNode): React.ReactNode {
  if (typeof desc !== 'string' || !desc.includes('·')) return desc
  const parts = desc.split('·')
  return parts.flatMap((part, i) =>
    i === parts.length - 1 ? [part] : [part, <span key={i} aria-hidden="true">·</span>],
  )
}

export function PageHeader({ title, enTitle, description, actions, className }: PageHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-4', className)}>
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-serif text-[clamp(1.875rem,4vw,2.5rem)] font-bold leading-none tracking-[-0.02em] text-enterprise-text text-balance">
            {title}
          </h1>
          {enTitle ? (
            <span lang="en" className="font-mono text-xs tracking-wide text-enterprise-muted">{enTitle}</span>
          ) : null}
        </div>
        {description ? (
          <div className="max-w-[65ch] font-mono text-xs leading-5 text-enterprise-muted">{renderDescription(description)}</div>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}
