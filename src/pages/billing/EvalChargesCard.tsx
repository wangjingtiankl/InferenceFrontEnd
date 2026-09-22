import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { useOrgQuery } from '@/lib/queries'
import { formatApiError } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { formatDateTimeLocale } from '@/lib/unwrap'
import { fetchEvalCharges, billingKeys } from '@/lib/resources/billing'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import type { EvalRunCharge } from '@/types/api'

// Per-run eval charges (GET /billing/eval/charges) — each settled run's priced
// line item. Totals only: the wire never carries a rate or source cost.
export function EvalChargesCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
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
          <Link to={`/eval/${encodeURIComponent(c.runId)}`} className="inline-flex items-center gap-1 text-enterprise-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            <CopyableId id={c.runId} len={10} />
          </Link>
        ),
      },
      {
        id: 'gpuType',
        header: t('billing.evalCharges.cols.gpu'),
        cell: (c) => <span className="font-mono">{c.gpuType}</span>,
      },
      {
        id: 'gpuSeconds',
        header: t('billing.evalCharges.cols.gpuSeconds'),
        cell: (c) => <span className="font-mono tabular-nums">{formatCount(c.gpuSeconds, locale)}s</span>,
      },
      {
        id: 'costCny',
        header: t('billing.evalCharges.cols.cost'),
        cell: (c) => <span className="font-mono tabular-nums">{cnyFmt.format(c.costCny)}</span>,
      },
    ],
    [t, locale, cnyFmt],
  )

  return (
    <BlueprintGrid>
      <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-sm font-semibold text-enterprise-text">
          {t('billing.evalCharges.title')}
        </div>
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
            getRowId={(c) => c.id}
          />
        )}
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
