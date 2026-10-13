import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatApiError } from '@/lib/api'
import { useOrgQuery } from '@/lib/queries'
import { projectsKeys, fetchProjectUsage, fetchProjectSpendLines, exportProjectStatement } from '@/lib/resources/projects'
import type { ProjectSpendLine } from '@/lib/resources/projects'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Table } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { ListError, ListSkeleton } from '@/components/ui/list-row'

/**
 * gh #199 slice B1 — the project bill card: rollup rollup + the spend lines
 * behind it + the white-label statement export (the reconciliation doc the
 * studio hands its client; lines always foot to the rollup numbers).
 */
export function UsageCard({ orgId, projectId }: { orgId: string; projectId: string }) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { toast } = useToast()

  const usageQ = useOrgQuery(projectsKeys.usage(projectId), (oid) => fetchProjectUsage(oid, projectId))
  const linesQ = useOrgQuery(projectsKeys.lines(projectId), (oid) => fetchProjectSpendLines(oid, projectId))
  const [exportingStatement, setExportingStatement] = useState(false)

  async function handleExportStatement() {
    setExportingStatement(true)
    try {
      const markdown = await exportProjectStatement(orgId, projectId)
      const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `statement-${projectId}.md`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast({ variant: 'error', title: t('projects.usage.statementFailed'), description: formatApiError(e, t('projects.usage.statementFailed')) })
    } finally {
      setExportingStatement(false)
    }
  }

  const usage = usageQ.data ?? null
  const spendRows: Array<{ key: string; cents: number }> = usage
    ? [
        { key: 'inference', cents: usage.inferenceCents },
        { key: 'training', cents: usage.trainingCents },
        { key: 'eval', cents: usage.evalCents },
        { key: 'reserved', cents: usage.reservedCents },
        { key: 'total', cents: usage.totalCents },
      ]
    : []

  return (
    <div className="border-b border-enterprise-border bg-enterprise-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('projects.usage.title')}</h2>
          <p className="text-xs tabular-nums text-enterprise-muted">{t('projects.usage.subtitle')}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleExportStatement()}
          disabled={exportingStatement}
          className="text-xs"
        >
          {exportingStatement ? t('projects.usage.statementExporting') : t('projects.usage.exportStatement')}
        </Button>
      </div>
      <div className="mt-4">
        {usageQ.isLoading ? (
          <ListSkeleton count={1} />
        ) : usageQ.isError ? (
          <ListError message={formatApiError(usageQ.error, t('projects.errors.failedToLoad'))} onRetry={() => void usageQ.refetch()} />
        ) : usage ? (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
            {spendRows.map((row) => (
              <div key={row.key} className={row.key === 'total' ? 'border-l-2 border-enterprise-indigo pl-3' : ''}>
                <dt className="text-xs text-enterprise-muted">{t(`projects.usage.${row.key}`)}</dt>
                <dd className={`mt-0.5 font-mono tabular-nums ${row.key === 'total' ? 'text-lg font-semibold text-enterprise-text' : 'text-sm text-enterprise-text'}`}>
                  {formatPrice(row.cents / 100, { locale })}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      {/* spend lines — the reconciliation rows behind the rollup */}
      {linesQ.isLoading ? (
        <ListSkeleton count={2} />
      ) : (linesQ.data?.length ?? 0) > 0 ? (
        <div className="mt-4">
          <Table<ProjectSpendLine>
            caption={t('projects.usage.linesTitle')}
            ariaLabel={t('projects.usage.linesTitle')}
            data={linesQ.data ?? []}
            getRowId={(l) => `${l.meterKey}:${l.refId ?? 'none'}:${l.occurredAt}`}
            columns={[
              {
                id: 'occurredAt',
                header: t('projects.usage.colTime'),
                cellClassName: 'whitespace-nowrap',
                cell: (l) => <span className="font-mono text-xs text-enterprise-muted">{formatDateLocale(l.occurredAt, locale)}</span>,
              },
              {
                id: 'meter',
                header: t('projects.usage.colCategory'),
                cell: (l) => <span className="text-xs text-enterprise-text">{t(`projects.usage.meter.${l.meterKey}`, { defaultValue: l.meterKey })}</span>,
              },
              {
                id: 'item',
                header: t('projects.usage.colItem'),
                cell: (l) =>
                  l.refLabel ? (
                    <span className="text-xs text-enterprise-text">{l.refLabel}</span>
                  ) : l.refId ? (
                    <span className="font-mono text-xs text-enterprise-muted">{shortId(l.refId, 10)}</span>
                  ) : (
                    <span className="text-xs text-enterprise-muted">—</span>
                  ),
              },
              {
                id: 'amount',
                header: t('projects.usage.colAmount'),
                headerClassName: 'text-right',
                cellClassName: 'text-right',
                cell: (l) => <span className="font-mono text-xs tabular-nums text-enterprise-text">{formatPrice(l.cents / 100, { locale })}</span>,
              },
            ]}
          />
        </div>
      ) : null}
    </div>
  )
}
