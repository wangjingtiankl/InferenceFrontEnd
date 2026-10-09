import { useEffect, useRef, useState } from 'react'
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
  createOrder,
  cancelOrder,
} from '@/lib/resources/contracts'
import type { ContractOrder, ContractBalanceEntryView, CreateOrderInput } from '@/lib/resources/contracts'
import { ORDER_ACTIONABLE_STATES, isOrderTerminal } from '@/lib/states'
import { CONTRACTS_POLL_MS } from '@/lib/constants'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import type { BadgeVariant } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { ListError, ListSkeleton, ListEmpty } from '@/components/ui/list-row'
import { Skeleton } from '@/components/ui/skeleton'
import { ChevronDown } from 'lucide-react'

/** Yuan string → integer cents (>=1) or null when empty/invalid. */
function yuanToCents(raw: string): number | null {
  const n = Number(raw)
  if (!raw.trim() || !Number.isFinite(n) || n <= 0) return null
  return Math.round(n * 100)
}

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
  const [amountYuan, setAmountYuan] = useState('')
  const [periodDays, setPeriodDays] = useState('')
  const [titleType, setTitleType] = useState<'personal' | 'company'>('company')
  const [title, setTitle] = useState('')
  const [taxId, setTaxId] = useState('')
  const [createErr, setCreateErr] = useState<string | null>(null)
  // 创建表单默认收起 — 空订单列表时自动展开
  const [formOpen, setFormOpen] = useState(false)

  const [confirmCancel, setConfirmCancel] = useState<ContractOrder | null>(null)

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
  useEffect(() => {
    if (orders.isSuccess && (orders.data ?? []).length === 0) setFormOpen(true)
  }, [orders.isSuccess, orders.data])

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: contractsKeys.all(activeOrgId) })
  }

  const create = useOrgMutation((orgId, input: CreateOrderInput) => createOrder(orgId, input), {
    onSuccess: () => {
      setAmountYuan('')
      setPeriodDays('')
      setTitle('')
      setTaxId('')
      setCreateErr(null)
      setFormOpen(false)
      invalidateAll()
      toast({ variant: 'success', title: t('contracts.toasts.createdTitle'), description: t('contracts.toasts.createdDesc') })
    },
    onError: (e) => {
      const msg = explainError(e, { t, scope: 'contracts', fallback: t('contracts.errors.failedToCreate') }).message
      setCreateErr(msg)
      toast({ variant: 'error', title: t('contracts.errors.failedToCreate'), description: msg })
    },
  })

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

  const amountCents = yuanToCents(amountYuan)
  const periodDaysNum = periodDays.trim() ? Math.max(1, Math.floor(Number(periodDays))) : undefined
  const createReady = amountCents !== null && title.trim().length > 0 && (titleType !== 'company' || taxId.trim().length > 0)

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!createReady || create.isPending || amountCents === null) return
    const input: CreateOrderInput = {
      amountCents,
      titleType,
      title: title.trim(),
      ...(titleType === 'company' && taxId.trim() ? { taxId: taxId.trim() } : {}),
      ...(periodDaysNum ? { settlementPeriodDays: periodDaysNum } : {}),
    }
    create.mutate(input)
  }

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
        <div className="flex items-center justify-end gap-2">
          {o.state === 'draft' ? (
            <span className="text-xs text-enterprise-muted">{t('contracts.operatorActionHint')}</span>
          ) : null}
          {ORDER_ACTIONABLE_STATES.has(o.state) ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmCancel(o)}
              className="text-xs"
            >
              {t('contracts.cancel')}
            </Button>
          ) : null}
        </div>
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
        {formOpen ? (
          <div id="contracts-create-panel" className="border-b border-enterprise-border bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('contracts.createTitle')}</h2>
              <p className="text-xs tabular-nums text-enterprise-muted">{t('contracts.createSubtitle')}</p>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="order-amount" className="text-xs tracking-wide">
                    {t('contracts.amountYuan')}
                  </Label>
                  <Input
                    id="order-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amountYuan}
                    onChange={(e) => setAmountYuan(e.target.value)}
                    placeholder="50000.00"
                    className="font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="order-period" className="text-xs tracking-wide">
                    {t('contracts.periodDays')}
                  </Label>
                  <Input
                    id="order-period"
                    type="number"
                    min="1"
                    step="1"
                    value={periodDays}
                    onChange={(e) => setPeriodDays(e.target.value)}
                    placeholder={t('contracts.periodDaysPlaceholder')}
                    className="text-xs"
                  />
                  <p className="text-xs text-enterprise-muted">{t('contracts.periodDaysHint')}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="order-title-type" className="text-xs tracking-wide">
                    {t('contracts.titleTypeLabel')}
                  </Label>
                  <Select
                    id="order-title-type"
                    value={titleType}
                    onChange={(e) => setTitleType(e.target.value as 'personal' | 'company')}
                    className="w-full"
                  >
                    <option value="company">{t('contracts.titleType.company')}</option>
                    <option value="personal">{t('contracts.titleType.personal')}</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="order-title" className="text-xs tracking-wide">
                    {t('contracts.invoiceTitle')}
                  </Label>
                  <Input
                    id="order-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={200}
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="order-tax" className="text-xs tracking-wide">
                    {t('contracts.taxId')}
                  </Label>
                  <Input
                    id="order-tax"
                    value={taxId}
                    onChange={(e) => setTaxId(e.target.value)}
                    maxLength={64}
                    placeholder={titleType === 'company' ? t('contracts.taxIdRequired') : ''}
                    className="text-xs"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3">
                {!createReady ? (
                  <span className="text-xs text-enterprise-muted">{t('contracts.createRequiredHint')}</span>
                ) : null}
                <Button type="submit" loading={create.isPending} disabled={!createReady}>
                  {t('contracts.createOrder')}
                </Button>
              </div>
              {createErr && <ListError message={createErr} className="mt-3" />}
            </form>
          </div>
        ) : null}

        {/* prepaid balance pool */}
        <div className="border-b border-enterprise-border bg-enterprise-surface p-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('contracts.balanceTitle')}</h2>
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
