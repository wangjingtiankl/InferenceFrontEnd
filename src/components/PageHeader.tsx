import { useTranslation } from 'react-i18next'

type PageHeaderProps = {
  titleKey: string
  descriptionKey?: string
  actions?: React.ReactNode
}

function renderDescription(desc: React.ReactNode): React.ReactNode {
  if (typeof desc !== 'string' || !desc.includes('·')) return desc
  const parts = desc.split('·')
  return parts.flatMap((part, i) =>
    i === parts.length - 1 ? [part] : [part, <span key={i} aria-hidden="true">·</span>],
  )
}

export function PageHeader({ titleKey, descriptionKey, actions }: PageHeaderProps) {
  const { t } = useTranslation()
  const resolvedTitle = t(titleKey) as string
  const resolvedDescription = descriptionKey ? (t(descriptionKey) as string) : undefined

  return (
    <div className="workspace-heading flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-serif text-h1 font-bold leading-none tracking-[-0.02em] text-enterprise-text text-balance">
            {resolvedTitle}
          </h1>
        </div>
        {resolvedDescription ? (
          <div className="max-w-[65ch] text-sm leading-6 text-enterprise-muted">
            {renderDescription(resolvedDescription)}
          </div>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}
