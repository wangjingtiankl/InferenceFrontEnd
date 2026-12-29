import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { useOrgQuery } from '@/lib/queries'
import { contractsKeys, fetchBalance, fetchOrders } from '@/lib/resources/contracts'

export function BillingSummary({ onTopup }: { onTopup: () => void }) {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cny = (cents: number) => formatPrice(cents / 100, { locale })
  const balanceQ = useOrgQuery(contractsKeys.balance, (orgId) => fetchBalance(orgId), {
    retry: 1,
    refetchOnWindowFocus: false,
  })
  const ordersQ = useOrgQuery(contractsKeys.orders, (orgId) => fetchOrders(orgId), {
    retry: 1,
    refetchOnWindowFocus: false,
  })
  const balance = balanceQ.data?.balance ?? null
  const orders = ordersQ.data ?? []
  const latest = orders.length > 0 ? orders[orders.length - 1]! : null

  const balanceStateLabel: Record<string, string> = {
    active: t('billing.summary.balanceStateActive'),
    expired: t('billing.summary.balanceStateExpired'),
    breakage: t('billing.summary.balanceStateBreakage'),
  }
  const orderStateLabel: Record<string, string> = {
    draft: t('billing.summary.orderDraft'),
    confirmed: t('billing.summary.orderConfirmed'),
    settled: t('billing.summary.orderSettled'),
    cancelled: t('billing.summary.orderCancelled'),
  }

  const cell = (label: string, value: React.ReactNode) => (
    <div className="min-w-0">
      <p className="text-xs text-enterprise-muted">{label}</p>
      <p className="mt-0.5 font-mono text-base tabular-nums text-enterprise-text">{value}</p>
    </div>
  )

  return (
    <section aria-label={t('billing.summary.title')} className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-sm font-semibold text-enterprise-text">{t('billing.summary.title')}</h2>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTopup}
            className="inline-flex min-h-8 items-center rounded-control bg-enterprise-indigo px-3.5 text-xs font-medium text-enterprise-on-accent hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2"
          >
            {t('consoleUx.billing.topUpNow')}
          </button>
          <Link
            to="/contracts"
            className="inline-flex min-h-8 items-center rounded-full border border-enterprise-border bg-enterprise-bg px-3.5 text-xs font-medium text-enterprise-text hover:border-enterprise-dim hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            {t('billing.summary.goContracts')}
          </Link>
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-3">
        {cell(
          t('billing.summary.balanceState'),
          balanceQ.isLoading ? (
            '—'
          ) : balance ? (
            <span title={balance.id}>
              {balanceStateLabel[balance.state] ?? balance.state}
              {balance.overdue ? (
                <span className="ml-1.5 font-sans text-xs text-enterprise-warning">
                  {t('billing.summary.balanceOverdue')}
                </span>
              ) : null}
            </span>
          ) : (
            '—'
          ),
        )}
        {cell(t('billing.summary.ordersLabel'), ordersQ.isLoading ? '—' : orders.length)}
        {cell(
          t('billing.summary.latestOrder'),
          latest ? (
            <span className="text-sm">
              {cny(latest.amountCents)}
              <span className="ml-1.5 font-sans text-xs text-enterprise-muted">
                {orderStateLabel[latest.state] ?? latest.state}
                {latest.overdue ? ` · ${t('billing.summary.balanceOverdue')}` : ''}
              </span>
            </span>
          ) : (
            '—'
          ),
        )}
      </div>
      <p className="mt-2 text-xs text-enterprise-muted">{t('billing.wallet.description')}</p>
    </section>
  )
}
