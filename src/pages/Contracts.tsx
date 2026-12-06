import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError, type TranslateFn } from '@/lib/api'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import {
  contractsKeys,
  fetchOrders,
  fetchBalance,
  fetchBalanceEntries,
  cancelOrder,
  createOrderCheckout,
} from '@/lib/resources/contracts'
import { safeCheckoutTarget } from '@/pages/billing/useWallet'
import { invoicesKeys, fetchInvoices, requestInvoice } from '@/lib/resources/invoices'
import type { ContractOrder, ContractBalanceEntry } from '@/lib/resources/contracts'
import { isOrderTerminal } from '@/lib/states'
import { CONTRACTS_POLL_MS } from '@/lib/constants'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { formatPrice } from '@/lib/format'
import { useOpenOn } from '@/lib/use-open-on'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import type { BadgeVariant } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { CreateOrderPanel } from './contracts/CreateOrderPanel'
import { OrderActions } from './contracts/OrderActions'
import { ListError, ListSkeleton, ListEmpty } from '@/components/ui/list-row'
import { ChevronDown } from 'lucide-react'

const STATE_PILL_TEXT: Record<BadgeVariant, string> = {
  default: 'text-enterprise-indigo',
  secondary: '',
  success: 'text-enterprise-success',
  warning: 'text-enterprise-warning',
  danger: 'text-enterprise-danger',
  info: 'text-enterprise-indigo',
  outline: '',
}

function statePillTextClass(state: string, domain?: Parameters<typeof stateBadge>[1]): string {
  return STATE_PILL_TEXT[stateBadge(state, domain)]
}

export function Contracts() {
  const { t } = useTranslation()
  const tr: TranslateFn = t
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'contracts.selectOrg', descKey: 'contracts.selectOrgHint' })
  const qc = useQueryClient()
  const { toast } = useToast()

  const [formOpen, setFormOpen] = useState(false)

  const [confirmCancel, setConfirmCancel] = useState<ContractOrder | null>(null)

  const [searchParams, setSearchParams] = useSearchParams()
  const checkoutFlow = searchParams.get('checkout')
  useEffect(() => {
    if (!checkoutFlow) return
    if (checkoutFlow === 'success') {
      toast({ variant: 'success', title: t('contracts.checkout.success') })
      if (activeOrgId) void qc.invalidateQueries({ queryKey: contractsKeys.all(activeOrgId) })
    } else {
      toast({ variant: 'info', title: t('contracts.checkout.cancelled') })
    }
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('checkout')
      return next
    }, { replace: true })
  }, [checkoutFlow, toast, t, qc, activeOrgId, setSearchParams])

  const payOrder = useOrgMutation(
    (orgId, orderId: string) =>
      createOrderCheckout(orgId, {
        orderId,
        successUrl: `${window.location.origin}/contracts?checkout=success`,
        cancelUrl: `${window.location.origin}/contracts?checkout=cancel`,
      }),
    {
      onSuccess: (checkout) => {
        const target = safeCheckoutTarget(checkout.url)
        if (!target) {
          toast({ variant: 'error', title: t('contracts.checkout.failed') })
          return
        }
        window.location.assign(target)
      },
      onError: (e) => {
        const msg = explainError(e, { t, scope: 'contracts', fallback: t('contracts.checkout.failed') }).message
        toast({ variant: 'error', title: t('contracts.checkout.failed'), description: msg })
      },
    },
  )

  const invoices = useOrgQuery(invoicesKeys.list, (orgId) => fetchInvoices(orgId))
  const invoicedOrderIds = new Set((invoices.data ?? []).map((i) => i.orderId).filter(Boolean))
  const invoiceOrder = useOrgMutation((orgId, orderId: string) => requestInvoice(orgId, { orderId }), {
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: invoicesKeys.all(activeOrgId) })
      toast({ variant: 'success', title: t('contracts.invoiceRequested') })
    },
    onError: (e) => {
      const msg = explainError(e, { t, scope: 'contracts', fallback: t('contracts.invoiceRequestFailed') }).message
      toast({ variant: 'error', title: t('contracts.invoiceRequestFailed'), description: msg })
    },
  })

  const orders = useOrgQuery(contractsKeys.orders, (orgId) => fetchOrders(orgId), {
    pollWhile: (data) => (data ?? []).some((o) => !isOrderTerminal(o.state)),
    pollMs: CONTRACTS_POLL_MS,
  })
  const hasPendingOrders = (orders.data ?? []).some((o) => !isOrderTerminal(o.state))
  const balance = useOrgQuery(contractsKeys.balance, (orgId) => fetchBalance(orgId), {
    pollWhile: () => hasPendingOrders,
    pollMs: CONTRACTS_POLL_MS,
    refetchOnWindowFocus: true,
  })
  const entries = useOrgQuery(
    contractsKeys.entries(balance.data?.balance?.id ?? 'none'),
    (orgId) => fetchBalanceEntries(orgId, balance.data!.balance!.id),
    { enabled: !!balance.data?.balance, pollWhile: () => hasPendingOrders, pollMs: CONTRACTS_POLL_MS, refetchOnWindowFocus: true },
  )

  const orderStateSig = (orders.data ?? []).map((o) => `${o.id}:${o.state}`).join(',')
  const seenOrderStates = useRef<string | null>(null)
  useEffect(() => {
    if (seenOrderStates.current !== null && seenOrderStates.current !== orderStateSig) {
      void qc.invalidateQueries({ queryKey: contractsKeys.balance(activeOrgId) })
    }
    seenOrderStates.current = orderStateSig
  }, [orderStateSig, activeOrgId, qc])

  const listEmpty = orders.isSuccess && (orders.data ?? []).length === 0
  useOpenOn(listEmpty, () => setFormOpen(true))

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: contractsKeys.all(activeOrgId) })
  }

  const cancel = useOrgMutation((orgId, orderId: string) => cancelOrder(orgId, orderId), {
    onSuccess: () => {
      setConfirmCancel(null)
      invalidateAll()
      toast({ variant: 'success', title: t('contracts.toasts.cancelledTitle'), description: t('contracts.toasts.cancelledDesc') })
    },
    onError: (e) => {
      setConfirmCancel(null)
      const msg = explainError(e, { t, scope: 'contracts', fallback: t('contracts.errors.failedToCancel') }).message
      toast({ variant: 'error', title: t('contracts.errors.failedToCancel'), description: msg })
    },
  })

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <PageHeader titleKey="contracts.title" descriptionKey="contracts.description" />
          </div>
          {orgGuard.node}
        </div>
      </BlueprintShell>
    )
  }

  const orderRows = orders.data ?? []
  const bal = balance.data?.balance ?? null
  const orderHints = Array.from(new Set(orderRows.flatMap((order) => {
    if (order.state !== 'draft') return []
    return [order.settlementPeriodDays === null ? 'contracts.payHintPrepay' : 'contracts.operatorActionHint']
  })))

  const columns: Column<ContractOrder>[] = [
    {
      id: 'id',
      header: t('contracts.table.order'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden sm:table-cell',
      cell: (o) => <CopyableId id={o.id} />,
    },
    {
      id: 'amount',
      header: t('contracts.table.amount'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap sm:table-cell',
      cell: (o) => <span className="font-mono tabular-nums text-enterprise-text">{formatPrice(o.amountCents / 100, { locale })}</span>,
    },
    {
      id: 'terms',
      header: t('contracts.table.terms'),
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden md:table-cell',
      cell: (o) => (
        <span className="text-enterprise-muted">
          {o.settlementPeriodDays ? t('contracts.termsPeriod', { days: o.settlementPeriodDays }) : t('contracts.termsPrepay')}
        </span>
      ),
    },
    {
      id: 'title',
      header: t('contracts.table.title'),
      headerClassName: 'hidden lg:table-cell',
      cellClassName: 'hidden lg:table-cell',
      cell: (o) => (
        <span className="text-enterprise-muted">
          {o.title}
          <span className="ml-1 text-enterprise-subtle">({t(`contracts.titleType.${o.titleType}`)})</span>
        </span>
      ),
    },
    {
      id: 'state',
      header: t('contracts.table.state'),
      cellClassName: 'whitespace-nowrap',
      cell: (o) => (
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="px-1.5 py-0">
            <span className={statePillTextClass(o.state, 'contract')}>
              {humanStateLabel(o.state, { t: tr, domain: 'contract' }).label}
            </span>
          </Badge>
        </div>
      ),
    },
    {
      id: 'created',
      header: t('contracts.table.created'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap sm:table-cell',
      cell: (o) => {
        const created = (() => {
          try {
            return formatDateLocale(o.createdAt, locale)
          } catch {
            return o.createdAt
          }
        })()
        return <span className="font-mono text-enterprise-muted">{created}</span>
      },
    },
    {
      id: 'actions',
      header: t('contracts.table.actions'),
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      cell: (o) => (
        <OrderActions
          order={o}
          invoiced={invoicedOrderIds.has(o.id)}
          paying={payOrder.isPending}
          invoicing={invoiceOrder.isPending}
          onPay={(orderId) => payOrder.mutate(orderId)}
          onInvoice={(orderId) => invoiceOrder.mutate(orderId)}
          onCancel={setConfirmCancel}
        />
      ),
    },
  ]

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
    <BlueprintShell>
      <div className="space-y-0">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="contracts.title"
            descriptionKey="contracts.description"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                  {t('contracts.orderCount', { count: orderRows.length })}
                </Badge>
                <Button
                  type="button"
                  variant={formOpen ? 'secondary' : 'default'}
                  size="sm"
                  onClick={() => setFormOpen((v) => !v)}
                  aria-expanded={formOpen}
                  aria-controls="contracts-create-panel"
                  className="shrink-0 gap-1.5"
                >
                  {formOpen ? t('contracts.createCollapse') : t('contracts.createTitle')}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </Button>
              </>
            }
          />
        </div>

        <CreateOrderPanel open={formOpen} onClose={() => setFormOpen(false)} />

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

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('contracts.listTitle')}</h2>
              <span className="text-xs tabular-nums text-enterprise-muted">{t('contracts.orderCount', { count: orderRows.length })}</span>
            </div>
          </div>
          {orderHints.length > 0 ? (
            <div className="space-y-1 border-b border-enterprise-border bg-enterprise-bg px-4 py-2">
              {orderHints.map((key) => <p key={key} className="text-xs leading-5 text-enterprise-muted">{t(key)}</p>)}
            </div>
          ) : null}
          {orders.isLoading ? (
            <div className="p-4">
              <ListSkeleton count={3} />
            </div>
          ) : orders.isError ? (
            <div className="p-4">
              <ListError message={formatApiError(orders.error, t('contracts.errors.failedToLoad'))} onRetry={() => void orders.refetch()} />
            </div>
          ) : orderRows.length === 0 ? (
            <div className="p-4">
              <ListEmpty
                illustration="generic"
                title={t('contracts.ordersEmpty')}
                action={
                  <Button size="sm" variant="outline" className="rounded-full" onClick={() => setFormOpen(true)}>
                    {t('contracts.createOrder')}
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="p-4">
              <div className="space-y-2 sm:hidden">
                {orderRows.map((o) => {
                  let created = o.createdAt
                  try { created = formatDateLocale(o.createdAt, locale) } catch {}
                  return (
                    <div key={o.id} className="space-y-2 rounded-card border border-enterprise-border bg-enterprise-bg p-3">
                      <div className="flex items-center justify-between gap-2">
                        <CopyableId id={o.id} />
                        <Badge variant="outline" className="px-1.5 py-0">
                          <span className={statePillTextClass(o.state, 'contract')}>
                            {humanStateLabel(o.state, { t: tr, domain: 'contract' }).label}
                          </span>
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-mono text-sm font-semibold tabular-nums text-enterprise-text">
                          {formatPrice(o.amountCents / 100, { locale })}
                        </span>
                        <span className="text-xs text-enterprise-muted">
                          {o.settlementPeriodDays ? t('contracts.termsPeriod', { days: o.settlementPeriodDays }) : t('contracts.termsPrepay')}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-enterprise-muted">
                        <span className="truncate">
                          {o.title} ({t(`contracts.titleType.${o.titleType}`)})
                        </span>
                        <span className="font-mono text-enterprise-subtle">{created}</span>
                      </div>
                      <div className="flex justify-end border-t border-enterprise-border pt-2">
                        <OrderActions
                          order={o}
                          invoiced={invoicedOrderIds.has(o.id)}
                          paying={payOrder.isPending}
                          invoicing={invoiceOrder.isPending}
                          onPay={(orderId) => payOrder.mutate(orderId)}
                          onInvoice={(orderId) => invoiceOrder.mutate(orderId)}
                          onCancel={setConfirmCancel}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="hidden sm:block">
                <Table<ContractOrder>
                  caption={t('contracts.listTitle')}
                  ariaLabel={t('contracts.listTitle')}
                  columns={columns}
                  data={orderRows}
                  density="compact"
                  getRowId={(row) => row.id}
                  emptyText={t('contracts.ordersEmpty')}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmCancel}
        onOpenChange={(open) => !open && setConfirmCancel(null)}
        title={t('contracts.cancelTitle')}
        description={t('contracts.cancelDesc', { id: confirmCancel ? shortId(confirmCancel.id, 8) : '' })}
        confirmText={t('contracts.cancelConfirm')}
        cancelText={t('contracts.cancelKeep')}
        variant="destructive"
        loading={cancel.isPending}
        onConfirm={() => confirmCancel && cancel.mutate(confirmCancel.id)}
        onCancel={() => setConfirmCancel(null)}
      />
    </BlueprintShell>
  )
}
