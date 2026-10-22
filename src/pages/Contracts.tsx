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
import type { ContractOrder, ContractBalanceEntryView } from '@/lib/resources/contracts'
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
import { Skeleton } from '@/components/ui/skeleton'
import { ChevronDown } from 'lucide-react'

/** Yuan string → integer cents (>=1) or null when empty/invalid. */
// State pills: semantic color on the TEXT inside an outline badge — keeps the
// stateBadge() meaning but drops the saturated fill (audit: 描边变体优先).
// Nested span (not a className override) so the color wins regardless of CSS order.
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

/**
 * 合同结算（/contracts）— 订单列表/创建/取消 + 预付余额池台账。
 * ADR-0030 的 contract → order → prepaid balance → drawdown 资金路径的控制台
 * 视图；确认/收款/签发许可是 operator-only `/admin` 路由（从不经边缘代理），
 * 不是租户契约 —— draft 订单由运营确认并登记到账后生效（RC blocker
 * 2026-09-27）。发票请求属于 invoicing 模块，在 Billing 页 —— 本页不重复。
 */
export function Contracts() {
  const { t } = useTranslation()
  const tr: TranslateFn = t
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'contracts.selectOrg', descKey: 'contracts.selectOrgHint' })
  const qc = useQueryClient()
  const { toast } = useToast()

  // ── Create-order form ──
  // 创建表单默认收起 — 空订单列表时自动展开
  const [formOpen, setFormOpen] = useState(false)

  const [confirmCancel, setConfirmCancel] = useState<ContractOrder | null>(null)

  // gh #199 — PREPAY self-serve checkout return flow. The cashier lands back
  // on /contracts?checkout=success|cancel; the orders query already polls
  // while any order is non-terminal, so success only needs a refresh nudge —
  // the sweep turns draft → settled when the trade confirms.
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
        // REACT-REDIRECT-001 — same target allowlist as wallet topup before
        // a money flow navigates the page away.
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

  // gh #199 — invoice application on the contract-order path (13-S4): an
  // order in confirmed|settled is an invoiceable obligation; the contract's
  // recorded invoicing details are authoritative so the request is one field
  // ({orderId}), no title re-keying.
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
  // 非终态订单 = 运营动作（确认/登记到账/签发）在路上 —— 余额与台账可能
  // 不经本会话的任何租户写操作而变更，跟着订单一起轮询。
  const hasPendingOrders = (orders.data ?? []).some((o) => !isOrderTerminal(o.state))
  // 余额还可能被钱包充值/用量扣款独立改动（与是否有待处理订单无关）——
  // 不常开轮询，回到标签页时刷新（全局 refetchOnWindowFocus 关闭，此处显式打开）。
  const balance = useOrgQuery(contractsKeys.balance, (orgId) => fetchBalance(orgId), {
    pollWhile: () => hasPendingOrders,
    pollMs: CONTRACTS_POLL_MS,
    refetchOnWindowFocus: true,
  })
  const entries = useOrgQuery(
    contractsKeys.entries(balance.data?.id ?? 'none'),
    (orgId) => fetchBalanceEntries(orgId, balance.data!.id),
    { enabled: !!balance.data, pollWhile: () => hasPendingOrders, pollMs: CONTRACTS_POLL_MS, refetchOnWindowFocus: true },
  )

  // 轮询观察到订单状态变化时刷新 'balance' 前缀 —— entries 键嵌在其下，
  // 一次 invalidation 同刷余额与台账；兜底三个查询计时器错开时最后一拍
  // （prepay 确认即结算在同一事务提交）的一致性。
  const orderStateSig = (orders.data ?? []).map((o) => `${o.id}:${o.state}`).join(',')
  const seenOrderStates = useRef<string | null>(null)
  useEffect(() => {
    if (seenOrderStates.current !== null && seenOrderStates.current !== orderStateSig) {
      void qc.invalidateQueries({ queryKey: contractsKeys.balance(activeOrgId) })
    }
    seenOrderStates.current = orderStateSig
  }, [orderStateSig, activeOrgId, qc])

  // 空订单列表自动展开创建面板，给出明显入口（canonical 列表为主区）
  // 空列表自动展开：按 React 的「来源变化时调整状态」写法在渲染期调整，同一次提交即展开（用户仍可手动收起）。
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
          <div className="p-4">{orgGuard.node}</div>
        </div>
      </BlueprintShell>
    )
  }

  const orderRows = orders.data ?? []
  const bal = balance.data ?? null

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

  const entryColumns: Column<ContractBalanceEntryView>[] = [
    {
      id: 'direction',
      header: t('contracts.entries.direction'),
      // nowrap — td 自带 break-words 会把 auto 列宽压到 1ch，CJK 方向词被竖排
      cellClassName: 'whitespace-nowrap',
      // Credit 三分：赠送 (grant) / 合同回款 (order-payment) / 充值 (topup)。
      // kind 缺席（旧后端未下发）时保持原充值标签，不得把回款/赠送读成充值。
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
      // 时间是 zh 长格式（2026年10月5日 08:00），<sm 与计量项一并收起保两列零滚动
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap sm:table-cell',
      cell: (en) => <span className="font-mono text-enterprise-muted">{formatDateLocale(en.createdAt, locale)}</span>,
    },
  ]

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* header — title + order count + create CTA */}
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
                  variant="secondary"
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

        {/* create order — collapsible panel；空订单列表时自动展开 */}
        <CreateOrderPanel open={formOpen} onClose={() => setFormOpen(false)} />

        {/* prepaid balance pool */}
        <div className="border-b border-enterprise-border bg-enterprise-surface p-4">
          <div className="space-y-1">
            <h2 className="text-section text-enterprise-text">{t('contracts.balanceTitle')}</h2>
            <p className="text-xs tabular-nums text-enterprise-muted">{t('contracts.balanceSubtitle')}</p>
          </div>
          <div className="mt-4">
            {balance.isLoading ? (
              <div className="space-y-2" aria-busy="true" aria-label={t('common.loading')}>
                <Skeleton variant="shimmer" className="h-7 w-48" />
                <Skeleton variant="shimmer" className="h-4 w-64" />
              </div>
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
                  <div className="space-y-2" aria-busy="true" aria-label={t('common.loading')}>
                    <Skeleton variant="shimmer" className="h-4 w-full" />
                    <Skeleton variant="shimmer" className="h-4 w-3/4" />
                  </div>
                ) : (entries.data ?? []).length > 0 ? (
                  <Table<ContractBalanceEntryView>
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

        {/* orders list */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('contracts.listTitle')}</h2>
              <span className="text-xs text-enterprise-muted">{t('contracts.orderCount', { count: orderRows.length })}</span>
            </div>
          </div>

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
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmCancel}
        onOpenChange={(open) => {
          if (!open) setConfirmCancel(null)
        }}
        title={t('contracts.cancelTitle')}
        description={t('contracts.cancelDesc', { id: confirmCancel ? shortId(confirmCancel.id, 8) : '' })}
        confirmText={t('contracts.cancel')}
        cancelText={t('common.cancel')}
        variant="destructive"
        loading={cancel.isPending}
        onConfirm={() => {
          if (confirmCancel) cancel.mutate(confirmCancel.id)
        }}
        onCancel={() => setConfirmCancel(null)}
      />
    </BlueprintShell>
  )
}
