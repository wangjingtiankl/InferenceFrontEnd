import { useTranslation } from 'react-i18next'
import type { UseQueryResult } from '@tanstack/react-query'
import { formatApiError, type TranslateFn } from '@/lib/api'
import { formatDateLocale } from '@/lib/unwrap'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { Badge, humanStateLabel, statePillTextClass } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { CopyableId } from '@/components/CopyableId'
import { ListError, ListSkeleton } from '@/components/ui/list-row'
import type { ContractBalance, ContractBalanceEntry } from '@/lib/resources/contracts'

export function BalanceSection({
  balance,
  entries,
}: {
  balance: UseQueryResult<{ balance: ContractBalance | null }, Error>
  entries: UseQueryResult<ContractBalanceEntry[], Error>
}) {
  const { t } = useTranslation()
  const tr: TranslateFn = t
  const { locale } = useLocale()
  const bal = balance.data?.balance ?? null

  const entryColumns: Column<ContractBalanceEntry>[] = [
    {
      id: 'direction',
      header: t('contracts.entries.direction'),
      cellClassName: 'whitespace-nowrap',
      cell: (en) => (
        <span className="text-enterprise-text">
          {en.direction === 'credit'
            ? t(`contracts.entries.${en.kind === 'grant' || en.kind === 'order-payment' ? en.kind : 'credit'}`)
            : t('contracts.entries.debit')}
        </span>
      ),
    },
    {
      id: 'amount',
      header: t('contracts.entries.amount'),
      headerClassName: 'text-right',
      cellClassName: 'whitespace-nowrap text-right',
      cell: (en) => (
        <span className={`font-mono ${en.direction === 'credit' ? 'text-enterprise-success' : 'text-enterprise-text'}`}>
          {en.direction === 'credit' ? '+' : '−'}{formatPrice(en.amountCents / 100, { locale })}
        </span>
      ),
    },
    {
      id: 'meterKey',
      header: t('contracts.entries.meterKey'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap font-mono text-enterprise-muted sm:table-cell',
      cell: (en) => <span className="font-mono text-enterprise-muted">{en.meterKey ?? '—'}</span>,
    },
    {
      id: 'at',
      header: t('contracts.entries.at'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap sm:table-cell',
      cell: (en) => <span className="font-mono text-enterprise-muted">{formatDateLocale(en.createdAt, locale)}</span>,
    },
  ]

  return (
    <div className="border-b border-enterprise-border bg-enterprise-surface p-4">
      <div className="space-y-1">
        <h2 className="text-section text-enterprise-text">{t('contracts.balanceTitle')}</h2>
        <p className="text-xs tabular-nums text-enterprise-muted">{t('contracts.balanceSubtitle')}</p>
      </div>
      <div className="mt-4">
        {balance.isLoading ? (
          <ListSkeleton count={2} />
        ) : balance.isError ? (
          <ListError message={formatApiError(balance.error, t('contracts.errors.failedToLoad'))} onRetry={() => void balance.refetch()} />
        ) : bal === null ? (
          <div className="text-xs text-enterprise-muted">{t('contracts.balanceEmpty')}</div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-enterprise-text">
                {formatPrice(bal.balanceCents / 100, { locale })}
              </span>
              <Badge variant="outline" className="px-1.5 py-0">
                <span className={statePillTextClass(bal.state, 'balance')}>
                  {humanStateLabel(bal.state, { t: tr, domain: 'balance' }).label}
                </span>
              </Badge>
              <Badge variant="outline" className="px-1.5 py-0">
                {bal.expiresAt ? t('contracts.balanceExpires', { date: formatDateLocale(bal.expiresAt, locale) }) : t('contracts.balanceNoExpiry')}
              </Badge>
              <CopyableId id={bal.id} />
            </div>
            {entries.isLoading ? (
              <ListSkeleton count={2} />
            ) : (entries.data ?? []).length > 0 ? (
              <Table<ContractBalanceEntry>
                caption={t('contracts.entries.caption')}
                ariaLabel={t('contracts.entries.caption')}
                columns={entryColumns}
                data={entries.data ?? []}
                density="compact"
                getRowId={(row) => row.id}
              />
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
