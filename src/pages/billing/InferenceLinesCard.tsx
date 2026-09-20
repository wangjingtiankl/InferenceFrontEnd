import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { formatDateLocale, formatDateTimeLocale } from '@/lib/unwrap'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import type { InferenceBillingLine } from '@/types/api'
import { useInferenceLines } from './useInferenceLines'

// Per-billed-unit inference lines (GET /billing/inference/lines). Page 1 rides
// useOrgQuery per committed filter set; "load more" continues the SAME keyset
// walk by echoing cursor + snapshotTime back — never a fresh walk mid-page.
export function InferenceLinesCard({ rangeFrom, rangeTo }: { rangeFrom: string; rangeTo: string }) {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
  const {
    kindFilter,
    setKindFilter,
    depInput,
    setDepInput,
    setDepFilter,
    first,
    lines,
    walk,
    moreLoading,
    moreErr,
    loadMore,
    partialWindow,
  } = useInferenceLines(rangeFrom, rangeTo)

  const columns = useMemo<Column<InferenceBillingLine>[]>(
    () => [
      {
        id: 'billedAt',
        header: t('billing.lines.cols.billedAt'),
        cell: (l) => <span className="whitespace-nowrap">{formatDateTimeLocale(l.billedAt, locale)}</span>,
      },
      {
        id: 'kind',
        header: t('billing.lines.cols.kind'),
        cell: (l) => (
          <span className="inline-flex items-center gap-1">
            <Badge variant={l.kind === 'request' ? 'info' : 'secondary'}>{t(`billing.lines.kinds.${l.kind}`)}</Badge>
            {l.isColdStart ? <span className="text-enterprise-muted">{t('billing.lines.coldStart')}</span> : null}
          </span>
        ),
      },
      {
        id: 'deploymentId',
        header: t('billing.lines.cols.deployment'),
        cell: (l) => <CopyableId id={l.deploymentId} len={8} />,
      },
      {
        id: 'ref',
        header: t('billing.lines.cols.ref'),
        cell: (l) => {
          const ref = l.requestId ?? l.cycleId
          return ref ? <CopyableId id={ref} len={12} /> : <span className="text-enterprise-muted">—</span>
        },
      },
      {
        id: 'gpu',
        header: t('billing.lines.cols.gpu'),
        cell: (l) => (
          <span className="whitespace-nowrap">
            {l.gpuType} ×{l.gpuCount}
          </span>
        ),
      },
      {
        id: 'billedGpuSeconds',
        header: t('billing.lines.cols.billedSeconds'),
        cell: (l) => <span className="tabular-nums">{formatCount(l.billedGpuSeconds, locale)}s</span>,
      },
      {
        id: 'detail',
        header: t('billing.lines.cols.detail'),
        cell: (l) =>
          l.kind === 'request' ? (
            <span className="text-enterprise-muted">{t('billing.lines.forwardPass', { seconds: l.forwardPassSeconds ?? '—' })}</span>
          ) : (
            <span className="text-enterprise-muted">
              {t('billing.lines.cycleBreakdown', { cold: l.coldStartSeconds ?? 0, idle: l.idleSeconds ?? 0 })}
            </span>
          ),
      },
      {
        id: 'costCny',
        header: t('billing.lines.cols.cost'),
        cell: (l) => <span className="tabular-nums">{cnyFmt.format(l.costCny)}</span>,
      },
    ],
    [t, locale, cnyFmt],
  )

  return (
    <BlueprintGrid>
      <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          <div className="font-mono text-sm tabular-nums font-medium tracking-wide text-enterprise-text">{t('billing.lines.title')}</div>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              setDepFilter(depInput.trim())
            }}
          >
            <Select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as '' | 'request' | 'occupancy_cycle')}
              className="h-8 font-mono text-xs tabular-nums"
              aria-label={t('billing.lines.kindFilterLabel')}
            >
              <option value="">{t('billing.lines.kindAll')}</option>
              <option value="request">{t('billing.lines.kinds.request')}</option>
              <option value="occupancy_cycle">{t('billing.lines.kinds.occupancy_cycle')}</option>
            </Select>
            <Input
              value={depInput}
              onChange={(e) => setDepInput(e.target.value)}
              placeholder={t('billing.lines.deploymentPlaceholder')}
              className="h-8 w-56 font-mono text-xs tabular-nums"
              aria-label={t('billing.lines.deploymentFilterLabel')}
            />
            <Button type="submit" variant="outline" size="sm" className="font-mono text-xs tabular-nums">
              {t('billing.lines.apply')}
            </Button>
          </form>
        </div>
        {partialWindow ? (
          <p className="border-b border-enterprise-border bg-enterprise-raised px-4 py-2 font-mono text-xs tabular-nums text-enterprise-muted">
            {t('billing.lines.partialWindow', { from: formatDateLocale(walk.linesAvailableFrom ?? '', locale) })}
          </p>
        ) : null}
        {first.isLoading ? (
          <div className="p-4">
            <ListSkeleton count={4} />
          </div>
        ) : first.isError ? (
          <div className="p-4">
            <ListError message={formatApiError(first.error, t('billing.lines.loadFailed'))} onRetry={first.refetch} />
          </div>
        ) : (
          <>
            <Table
              caption={t('billing.lines.caption')}
              columns={columns}
              data={lines}
              density="compact"
              emptyText={t('billing.lines.empty')}
              getRowId={(l) => l.id}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-enterprise-border bg-enterprise-raised px-4 py-2">
              <span className="font-mono text-xs tabular-nums text-enterprise-muted">
                {t('billing.lines.shown', { count: formatCount(lines.length, locale) })}
              </span>
              {moreErr ? (
                <span className="font-mono text-xs tabular-nums text-enterprise-danger" role="alert">
                  {moreErr}
                </span>
              ) : null}
              {walk.nextCursor ? (
                <Button variant="outline" size="sm" onClick={() => void loadMore()} disabled={moreLoading} className="font-mono text-xs tabular-nums">
                  {moreLoading ? t('billing.lines.loadingMore') : t('billing.lines.loadMore')}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
