// Failure-hint block shared by the create form and the job detail page — one
// markup so the quota/dead-hub-base guidance can't drift between callers.
import { Link } from 'react-router-dom'
import { ListError } from '@/components/ui/list-row'
import { useTranslation } from 'react-i18next'

export function JobErrorHint({
  err,
  isQuotaError,
  isUpstreamUnreachable,
  baseModelId,
}: {
  err: string
  isQuotaError: boolean
  isUpstreamUnreachable: boolean
  baseModelId?: string
}) {
  const { t } = useTranslation()
  return isQuotaError || isUpstreamUnreachable ? (
    <div className="rounded-none border border-dashed border-enterprise-border bg-enterprise-bg p-3 text-sm text-enterprise-text">
      {isUpstreamUnreachable ? (
        <>
          <span className="block text-xs leading-5">{t('training.toast.upstreamUnreachable')}</span>
          <Link
            to={baseModelId ? `/models/${baseModelId}` : '/models'}
            className="mt-1.5 inline-flex items-center gap-1 rounded-none border border-enterprise-border bg-enterprise-surface px-2.5 py-1.5 text-xs font-medium text-enterprise-indigo hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {t('training.toast.goReimport')} <span aria-hidden="true">→</span>
          </Link>
        </>
      ) : (
        <span className="font-mono text-xs break-all">{err}</span>
      )}
      {isQuotaError && (
        <div className="mt-1.5 rounded-none border border-dashed border-enterprise-border bg-enterprise-bg px-2.5 py-2 text-xs leading-5 text-enterprise-muted">
          {t('training.quotaHint')}
        </div>
      )}
    </div>
  ) : (
    <ListError message={err} />
  )
}
