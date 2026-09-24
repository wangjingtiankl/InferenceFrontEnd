import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '@/components/ui/empty-state'

type NoOrgStateProps = {
  /** i18n key for the empty-state title (e.g. 'common.noOrgTitle') */
  titleKey: string
  /** optional i18n key for the description line */
  descKey?: string
  /** override the default "select org" link action */
  action?: ReactNode
  className?: string
}

/**
 * Unified empty state for org-scoped pages rendered without an active org.
 * Default action links to '/dashboard' — keeps the user inside the console
 * shell where the header org picker lives ('/' is the public landing page).
 */
export function NoOrgState({ titleKey, descKey, action, className }: NoOrgStateProps) {
  const { t } = useTranslation()
  const resolvedAction =
    action !== undefined ? (
      action
    ) : (
      <Link
        to="/dashboard"
        className="inline-flex min-h-9 items-center justify-center rounded-full bg-enterprise-indigo px-5 text-sm font-medium text-white hover:bg-[#6366F1]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
      >
        {t('common.selectOrg')}
      </Link>
    )

  return (
    <EmptyState
      variant="empty"
      illustration="generic"
      title={t(titleKey)}
      description={descKey ? t(descKey) : undefined}
      action={resolvedAction}
      className={className}
    />
  )
}
