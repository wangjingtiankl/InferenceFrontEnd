import { formatApiError } from '@/lib/api'
import { explainStoredError } from '@/lib/error-taxonomy'
import { BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { ListError } from '@/components/ui/list-row'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { useTranslation } from 'react-i18next'
import type { UseQueryResult } from '@tanstack/react-query'
import type { DeploymentTimeline } from '@/types/api'

export function TimelineGrid({ timelineQ }: { timelineQ: UseQueryResult<DeploymentTimeline, Error> }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  return (
    <>
          <BlueprintGridCell className="bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('deploymentDetail.timeline.title')}</h2>
              <p className="text-xs leading-4 text-enterprise-muted">{t('deploymentDetail.timeline.desc')}</p>
            </div>
          </BlueprintGridCell>
          <BlueprintGridCell className="bg-enterprise-surface p-4 space-y-4">
            {timelineQ.isLoading ? (
              <div className="space-y-2" aria-busy="true" aria-label={t('common.loading')}>
                <Skeleton variant="shimmer" className="h-6 w-full" />
                <Skeleton variant="shimmer" className="h-6 w-3/4" />
                <Skeleton variant="shimmer" className="h-6 w-1/2" />
              </div>
            ) : timelineQ.isError ? (
              <ListError message={formatApiError(timelineQ.error, t('deploymentDetail.timeline.loadFailed'))} onRetry={() => timelineQ.refetch()} />
            ) : timelineQ.data ? (
              <>
                {timelineQ.data.failure ? (
                  <div className="rounded-none border border-enterprise-danger bg-enterprise-surface p-4" role="alert">
                    <p className="font-serif text-sm font-bold text-enterprise-danger">{t('deploymentDetail.timeline.failureTitle')}</p>
                    <dl className="mt-2 space-y-1 font-mono text-xs text-enterprise-danger">
                      {timelineQ.data.failure.code ? (
                        <div className="flex flex-wrap gap-2">
                          <dt className="font-sans text-enterprise-danger/70">{t('deploymentDetail.timeline.failureCode')}</dt>
                          <dd className="break-all">{timelineQ.data.failure.code}</dd>
                        </div>
                      ) : null}
                      {timelineQ.data.failure.code || timelineQ.data.failure.cause ? (
                        <div className="flex flex-wrap gap-2">
                          <dt className="font-sans text-enterprise-danger/70">{t('deploymentDetail.timeline.failureCause')}</dt>
                          <dd className="break-all">{explainStoredError(timelineQ.data.failure.code, t, t('deploymentDetail.timeline.unknownFailure'))}</dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>
                ) : null}
                {timelineQ.data.events.length === 0 ? (
                  <p className="text-xs text-enterprise-muted">{t('deploymentDetail.timeline.empty')}</p>
                ) : (
                  <ol className="space-y-0" aria-label={t('deploymentDetail.timeline.title')}>
                    {timelineQ.data.events.map((ev, idx) => {
                      const suffix = ev.kind.split('.').pop() ?? ev.kind
                      const label = t(`deploymentDetail.timeline.kinds.${suffix}`, { defaultValue: ev.kind })
                      return (
                        <li key={`${ev.kind}:${ev.at}:${idx}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-enterprise-border py-2 last:border-0">
                          <span className="shrink-0 font-mono text-xs text-enterprise-muted">{formatDateLocale(ev.at, locale)}</span>
                          <span className="font-mono text-xs font-medium text-enterprise-text">{label}</span>
                          {ev.code ? <span className="font-mono text-xs text-enterprise-muted">[{ev.code}]</span> : null}
                          {ev.cause ? <span className="min-w-0 flex-1 break-all font-mono text-xs text-enterprise-muted">{explainStoredError(ev.code, t, t('deploymentDetail.timeline.eventDetailsUnavailable'))}</span> : null}
                        </li>
                      )
                    })}
                  </ol>
                )}
              </>
            ) : null}
          </BlueprintGridCell>
    </>
  )
}
