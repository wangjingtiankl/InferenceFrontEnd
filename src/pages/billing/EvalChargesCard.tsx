import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { useOrgQuery } from '@/lib/queries'
import { formatApiError } from '@/lib/api'
import { formatCount, formatPrice } from '@/lib/format'
import { formatDateTimeLocale } from '@/lib/unwrap'
import { fetchEvalCharges, billingKeys } from '@/lib/resources/billing'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'
import { Badge } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { ChevronDown } from 'lucide-react'
import type { EvalRunCharge } from '@/types/api'

// Per-run eval charges (GET /billing/eval/charges) — each settled run's priced
// line item. Totals only: the wire never carries a rate, a source cost or the
// card the run used (#58). A run that FAILED after some of its legs had drawn
// has no line item — its row carries `id: null` and the amount it did pay,
// marked as partly charged (#62).
export function EvalChargesCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const charges = useOrgQuery(billingKeys.evalCharges, (orgId) => fetchEvalCharges(orgId, { limit: 50 }))

  const columns = useMemo<Column<EvalRunCharge>[]>(
    () => [
      {
        id: 'createdAt',
        header: t('billing.evalCharges.cols.settledAt'),
        cell: (c) => <span className="whitespace-nowrap font-mono">{formatDateTimeLocale(c.createdAt, locale)}</span>,
      },
      {
        id: 'runId',
        header: t('billing.evalCharges.cols.run'),
        cell: (c) => (
          <span className="inline-flex items-center gap-1.5">
            <Link to={`/eval/${encodeURIComponent(c.runId)}`} className="inline-flex items-center gap-1 text-enterprise-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              <CopyableId id={c.runId} len={10} />
            </Link>
            {c.partiallyCharged ? (
              <Badge variant="warning" className="whitespace-nowrap px-1.5 py-0 text-[11px]">{t('billing.evalCharges.partial')}</Badge>
            ) : null}
          </span>
        ),
      },
      {
        id: 'chargedCny',
        header: t('billing.evalCharges.cols.cost'),
        cell: (c) => <span className="font-mono tabular-nums">{formatPrice(c.chargedCny, { locale })}</span>,
      },
    ],
    [t, locale],
  )

  return (
    <BlueprintGrid>
      <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
        {/* Per-run detail lines — collapsed by default like the inference
            lines card; mounted, so the query still runs. */}
        <details className="group">
          <summary className="flex min-h-10 cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-3 hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-enterprise-indigo">
            <span className="text-sm font-semibold text-enterprise-text">{t('billing.evalCharges.title')}</span>
            {charges.isError ? (
              <span className="text-xs text-enterprise-danger" role="status">
                {formatApiError(charges.error, t('billing.evalCharges.loadFailed'))}
              </span>
            ) : (
              <span className="text-xs text-enterprise-muted">
                {t('billing.evalCharges.shown', { count: formatCount(charges.data?.length ?? 0, locale) })}
              </span>
            )}
            <ChevronDown
              className="ml-auto h-3.5 w-3.5 text-enterprise-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </summary>
          <div className="border-t border-enterprise-border">
        {charges.isLoading ? (
          <div className="p-4">
            <ListSkeleton count={3} />
          </div>
        ) : charges.isError ? (
          <div className="p-4">
            <ListError message={formatApiError(charges.error, t('billing.evalCharges.loadFailed'))} onRetry={charges.refetch} />
          </div>
        ) : (
          <Table
            caption={t('billing.evalCharges.caption')}
            columns={columns}
            data={charges.data ?? []}
            density="compact"
            emptyText={t('billing.evalCharges.empty')}
            getRowId={(c) => c.id ?? c.runId}
          />
        )}
          </div>
        </details>
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
