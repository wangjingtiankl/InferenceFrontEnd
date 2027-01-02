import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { formatPrice } from '@/lib/format'
import { JsonViewer } from '@/components/JsonViewer'
import { ListSkeleton, ListError, ListEmpty } from '@/components/ui/list-row'
import type { BillingUsageResponse } from '@/lib/resources/billing'

export function UsageBlock({
  query,
  emptyLabel,
}: {
  query: { data: BillingUsageResponse | undefined; isLoading: boolean; isFetching?: boolean; isError: boolean; error: unknown; refetch?: () => void }
  emptyLabel: string
}) {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  if (query.isLoading) return <ListSkeleton count={3} />
  if (query.isError) {
    return <ListError message={formatApiError(query.error, t('billing.failedToLoad'))} onRetry={query.refetch} />
  }
  const usage = query.data?.usage
  if (usage && usage.value > 0) {
    const valueMain = formatPrice(usage.value, { locale })
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-px bg-enterprise-border border border-enterprise-border">
          <div className="bg-enterprise-surface p-3">
            <div className="text-sm tracking-wide text-enterprise-muted">
              {t('billing.cost')}
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-enterprise-text" title={String(usage.value)}>
              {valueMain}
            </div>
          </div>
          <div className="bg-enterprise-surface p-3">
            <details className="text-sm text-enterprise-muted">
              <summary className="cursor-pointer">{t('observability.labels.aggregation')}</summary>
              <div className="mt-1 font-mono text-xs tabular-nums">{usage.aggregation} · {usage.source}</div>
              <div className="mt-1 break-words font-mono text-xs tabular-nums">{usage.periodStart} – {usage.periodEnd}</div>
            </details>
          </div>
        </div>
        <Link
          to="/observability"
          className="inline-flex text-sm text-enterprise-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          {t('billing.viewByDeployment')}
        </Link>
        <JsonViewer data={query.data} title={t('common.rawPayload')} variant="reference" collapsedLabel={t('common.rawPayload')} />
      </div>
    )
  }
  return <ListEmpty title={emptyLabel} description={t('billing.tryWiderDateRange')} />
}
