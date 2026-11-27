import type { UseQueryResult } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import { explainError } from '@/lib/error-taxonomy'
import { formatDateLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import type { DeploymentFailure } from '@/types/api'

/** The read face for a deployment whose row is already gone: code/message and
 *  timestamps come from the durable fact, never from a live container. */
export function DeploymentFailureDetail({
  failureQ,
}: {
  failureQ: UseQueryResult<DeploymentFailure, Error>
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()

  if (failureQ.isError) {
    return (
      <ListError
        message={explainError(failureQ.error, {
          scope: 'deployments',
          fallback: t('deploymentDetail.deletedFailure.loadFailed'),
          t,
        }).message}
        onRetry={() => failureQ.refetch()}
      />
    )
  }
  if (failureQ.isLoading || !failureQ.data) return <ListSkeleton count={2} />

  const fact = failureQ.data
  const hasReason = fact.failureCode !== null || fact.failureMessage !== null

  return (
    <section
      aria-labelledby="deleted-deployment-failure-title"
      className="border border-enterprise-border bg-enterprise-surface"
    >
      <div className="space-y-1 border-b border-enterprise-border p-4">
        <h2 id="deleted-deployment-failure-title" className="text-sm font-semibold text-enterprise-text">
          {t('deploymentDetail.deletedFailure.title')}
        </h2>
        <p className="text-xs leading-5 text-enterprise-muted">
          {t(hasReason
            ? 'deploymentDetail.deletedFailure.desc'
            : 'deploymentDetail.deletedFailure.noReason')}
        </p>
      </div>
      <dl className="divide-y divide-enterprise-border">
        {hasReason ? (
          <div className="grid gap-1 px-4 py-3">
            <dt className="text-xs text-enterprise-muted">{t('deploymentDetail.timeline.failureCode')}</dt>
            <dd className="break-all font-mono text-sm text-enterprise-text">{fact.failureCode ?? '—'}</dd>
          </div>
        ) : null}
        {hasReason ? (
          <div className="grid gap-1 px-4 py-3">
            <dt className="text-xs text-enterprise-muted">{t('deploymentDetail.timeline.failureCause')}</dt>
            <dd className="whitespace-pre-wrap break-words text-sm leading-5 text-enterprise-text">
              {fact.failureMessage ?? '—'}
            </dd>
          </div>
        ) : null}
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
          <dt className="text-xs text-enterprise-muted">{t('deploymentDetail.deletedFailure.failedAt')}</dt>
          <dd className="font-mono text-xs tabular-nums text-enterprise-text">
            {fact.failedAt ? formatDateLocale(fact.failedAt, locale) : '—'}
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
          <dt className="text-xs text-enterprise-muted">{t('deploymentDetail.deletedFailure.deletedAt')}</dt>
          <dd className="font-mono text-xs tabular-nums text-enterprise-text">
            {fact.deletedAt ? formatDateLocale(fact.deletedAt, locale) : '—'}
          </dd>
        </div>
      </dl>
      <p className="border-t border-enterprise-border px-4 py-3 text-xs leading-5 text-enterprise-muted">
        {t('deploymentDetail.deletedFailure.logTailUnavailable')}
      </p>
    </section>
  )
}
