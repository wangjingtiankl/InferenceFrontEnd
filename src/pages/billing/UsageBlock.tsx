import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatCount } from '@/lib/format'
import { formatDateLocale } from '@/lib/unwrap'
import { JsonViewer } from '@/components/JsonViewer'
import { BarChart3 } from '@/components/ui/icon'
import { TerminalCardDark } from '@/components/blueprint/TerminalCard'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import type { BillingUsageResponse } from '@/lib/resources/billing'

// Usage aggregate block — GET /billing/{domain}/usage peels to {usage: MeteredUsage}
// ({value, periodStart, periodEnd, aggregation, source, rollupLag}). value is
// GPU-seconds for inference/training and the CNY charge for storage.
export function UsageBlock({
  query,
  emptyLabel,
  unit,
}: {
  query: { data: BillingUsageResponse | undefined; isLoading: boolean; isFetching?: boolean; isError: boolean; error: unknown; refetch?: () => void }
  emptyLabel: string
  unit: 'gpu-second' | 'cny'
}) {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
  if (query.isLoading) return <ListSkeleton count={3} />
  if (query.isError) {
    const msg = query.error instanceof Error ? query.error.message : t('billing.failedToLoad')
    return <ListError message={msg} onRetry={query.refetch} />
  }
  const usage = query.data?.usage
  if (usage && usage.value > 0) {
    const valueMain = unit === 'cny' ? cnyFmt.format(usage.value) : `${formatCount(Math.round(usage.value), locale)}s`
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-px bg-enterprise-border border border-enterprise-border">
          <div className="bg-enterprise-surface p-3">
            <div className="font-mono text-sm tabular-nums tracking-wide text-enterprise-subtle">
              {unit === 'cny' ? t('billing.cost') : t('common.labels.gpuSeconds')}
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-enterprise-text" title={String(usage.value)}>
              {valueMain}
            </div>
            <div className="mt-1 font-mono text-sm tabular-nums text-enterprise-subtle">
              {unit === 'cny' ? t('billing.currencyCny') : 'GPU·s'}
            </div>
          </div>
          <div className="bg-enterprise-surface p-3">
            <div className="font-mono text-sm tabular-nums tracking-wide text-enterprise-subtle">{t('observability.labels.aggregation')}</div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-enterprise-text">
              {usage.aggregation} · {usage.source}
            </div>
            <div className="mt-1 font-mono text-sm tabular-nums text-enterprise-subtle">
              {formatDateLocale(usage.periodStart, locale)} – {formatDateLocale(usage.periodEnd, locale)}
            </div>
          </div>
        </div>
        <Link
          to="/observability"
          className="inline-flex font-mono text-sm tabular-nums text-enterprise-indigo hover:text-[#818cf8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          {t('billing.viewByDeployment')}
        </Link>
        <TerminalCardDark className="p-0 overflow-hidden">
          <div className="border-b border-enterprise-border px-3 py-2 font-mono text-sm tabular-nums text-[#FAFAFA]/70">{t('common.rawPayload')}</div>
          <div className="p-2">
            <JsonViewer data={query.data} defaultCollapsed={true} maxHeight="320px" />
          </div>
        </TerminalCardDark>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center justify-center gap-2 border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
      <BarChart3 className="h-6 w-6 text-enterprise-muted" aria-hidden="true" />
      <p className="font-mono text-sm tabular-nums text-enterprise-muted">{emptyLabel}</p>
      <p className="font-mono text-sm text-enterprise-subtle">{t('billing.tryWiderDateRange')}</p>
    </div>
  )
}
