import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { ApiError, formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import {
  contractsKeys,
  fetchOrders,
  fetchBalance,
  fetchBalanceEntries,
  createOrder,
  confirmOrder,
  cancelOrder,
  recordPayment,
} from '@/lib/resources/contracts'
import type { ContractOrder, CreateOrderInput, RecordPaymentInput } from '@/lib/resources/contracts'
import { ORDER_ACTIONABLE_STATES, ORDER_PAYABLE_STATES } from '@/lib/states'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import type { BadgeVariant } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CopyableId } from '@/components/CopyableId'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { PageHeader } from '@/components/PageHeader'
import { ListError } from '@/components/ui/list-row'

type TranslateFn = (key: string, opts?: Record<string, unknown>) => string

/** contract-settlement error codes → humanized copy (codes are product-owned,
 *  contractSettlement.* / invoicing.*; INVALID_ARGUMENT covers Zod failures). */
function humanizeContractError(e: unknown, t: TranslateFn, fallback: string): string {
  const code = e instanceof ApiError ? e.code : ''
  if (code.includes('ORDER_INVALID_STATE')) return t('contracts.errors.invalidState')
  if (code.includes('PAYMENT_OVERPAYS_ORDER')) return t('contracts.errors.overpays')
  if (code.includes('ORDER_NOT_FOUND')) return t('contracts.errors.orderNotFound')
  return formatApiError(e, fallback)
}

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
 * 合同结算（/contracts）— 订单列表/创建/确认/取消/收款 + 预付余额池台账。
 * ADR-0030 的 contract → order → prepaid balance → drawdown 资金路径的控制台
 * 视图；payments 是订单的子动作（POST /orders/:id/payments），不是顶层资源。
 * 发票请求属于 invoicing 模块，在 Billing 页 —— 本页不重复。
 */
export function Contracts() {
  const { t } = useTranslation()
  const tr = t as unknown as TranslateFn
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()

  // ── Create-order form ──
  const [amountYuan, setAmountYuan] = useState('')
  const [plan, setPlan] = useState('committed')
  const [periodDays, setPeriodDays] = useState('')
  const [reservationId, setReservationId] = useState('')
  const [titleType, setTitleType] = useState<'personal' | 'company'>('company')
  const [title, setTitle] = useState('')
  const [taxId, setTaxId] = useState('')
  const [createErr, setCreateErr] = useState<string | null>(null)

  const [confirmCancel, setConfirmCancel] = useState<ContractOrder | null>(null)
  const [payOrder, setPayOrder] = useState<ContractOrder | null>(null)
  const [payAmountYuan, setPayAmountYuan] = useState('')
  const [payReference, setPayReference] = useState('')
  const [payErr, setPayErr] = useState<string | null>(null)

  const orders = useOrgQuery(contractsKeys.orders, (orgId) => fetchOrders(orgId))
  const balance = useOrgQuery(contractsKeys.balance, (orgId) => fetchBalance(orgId))
  const entries = useOrgQuery(
    contractsKeys.entries(balance.data?.id ?? 'none'),
    (orgId) => fetchBalanceEntries(orgId, balance.data!.id),
    { enabled: !!balance.data },
  )

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: contractsKeys.all(activeOrgId) })
  }

  const create = useOrgMutation((orgId, input: CreateOrderInput) => createOrder(orgId, input), {
    onSuccess: () => {
      setAmountYuan('')
      setPeriodDays('')
      setReservationId('')
      setTitle('')
      setTaxId('')
      setCreateErr(null)
      invalidateAll()
      toast({ variant: 'success', title: t('contracts.toasts.createdTitle'), description: t('contracts.toasts.createdDesc') })
    },
    onError: (e) => {
      const msg = humanizeContractError(e, tr, t('contracts.errors.failedToCreate'))
      setCreateErr(msg)
      toast({ variant: 'error', title: t('contracts.errors.failedToCreate'), description: msg })
    },
  })

  const confirm = useOrgMutation((orgId, orderId: string) => confirmOrder(orgId, orderId), {
    onSuccess: () => {
      invalidateAll()
      toast({ variant: 'success', title: t('contracts.toasts.confirmedTitle'), description: t('contracts.toasts.confirmedDesc') })
    },
    onError: (e) => {
      const msg = humanizeContractError(e, tr, t('contracts.errors.failedToConfirm'))
      toast({ variant: 'error', title: t('contracts.errors.failedToConfirm'), description: msg })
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
      const msg = humanizeContractError(e, tr, t('contracts.errors.failedToCancel'))
      toast({ variant: 'error', title: t('contracts.errors.failedToCancel'), description: msg })
    },
  })

  const pay = useOrgMutation(
    (orgId, vars: { orderId: string; input: RecordPaymentInput }) => recordPayment(orgId, vars.orderId, vars.input),
    {
      onSuccess: () => {
        setPayOrder(null)
        setPayAmountYuan('')
        setPayReference('')
        setPayErr(null)
        invalidateAll()
        toast({ variant: 'success', title: t('contracts.toasts.paidTitle'), description: t('contracts.toasts.paidDesc') })
      },
      onError: (e) => {
        const msg = humanizeContractError(e, tr, t('contracts.errors.failedToPay'))
        setPayErr(msg)
        toast({ variant: 'error', title: t('contracts.errors.failedToPay'), description: msg })
      },
    },
  )

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <PageHeader titleKey="contracts.title" descriptionKey="contracts.description" />
        <div className="overflow-hidden border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
          <div role="alert" className="font-mono text-xs tabular-nums text-enterprise-subtle">
            {t('contracts.selectOrg')}
          </div>
          <p className="mt-2 font-mono text-xs tabular-nums text-enterprise-muted">{t('contracts.selectOrgHint')}</p>
        </div>
      </div>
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
      plan: plan.trim() || 'committed',
      titleType,
      title: title.trim(),
      ...(titleType === 'company' && taxId.trim() ? { taxId: taxId.trim() } : {}),
      ...(periodDaysNum ? { settlementPeriodDays: periodDaysNum } : {}),
      ...(reservationId.trim() ? { reservationId: reservationId.trim() } : {}),
    }
    create.mutate(input)
  }

  const payCents = yuanToCents(payAmountYuan)
  const handlePay = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!payOrder || payCents === null || !payReference.trim() || pay.isPending) return
    pay.mutate({ orderId: payOrder.id, input: { amountCents: payCents, reference: payReference.trim() } })
  }

  const columns: Column<ContractOrder>[] = [
    {
      id: 'id',
      header: t('contracts.table.order'),
      cell: (o) => <CopyableId id={o.id} />,
    },
    {
      id: 'amount',
      header: t('contracts.table.amount'),
      cell: (o) => <span className="tabular-nums text-enterprise-text">{formatPrice(o.amountCents / 100, { locale })}</span>,
    },
    {
      id: 'plan',
      header: t('contracts.table.plan'),
      cell: (o) => <span className="text-enterprise-muted">{o.plan}</span>,
    },
    {
      id: 'terms',
      header: t('contracts.table.terms'),
      cell: (o) => (
        <span className="text-enterprise-muted">
          {o.settlementPeriodDays ? t('contracts.termsPeriod', { days: o.settlementPeriodDays }) : t('contracts.termsPrepay')}
        </span>
      ),
    },
    {
      id: 'title',
      header: t('contracts.table.title'),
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
      cell: (o) => (
        // Single true status: overdue wins over the order state (a confirmed
        // order past its close date reads as 逾期, not 有效+逾期 both).
        <div className="flex items-center gap-1.5">
          {o.overdue ? (
            <Badge variant="outline" className="px-1.5 py-0">
              <span className="text-enterprise-warning">{t('contracts.overdue')}</span>
            </Badge>
          ) : (
            <Badge variant="outline" className="px-1.5 py-0">
              <span className={statePillTextClass(o.state, 'contract')}>
                {humanStateLabel(o.state, { t: tr, domain: 'contract' }).label}
              </span>
            </Badge>
          )}
        </div>
      ),
    },
    {
      id: 'created',
      header: t('contracts.table.created'),
      cell: (o) => {
        const created = (() => {
          try {
            return formatDateLocale(o.createdAt, locale)
          } catch {
            return o.createdAt
          }
        })()
        return <span className="text-enterprise-muted">{created}</span>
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
            <Button
              variant="outline"
              size="sm"
              disabled={confirm.isPending}
              onClick={() => confirm.mutate(o.id)}
              className="font-mono text-xs tabular-nums"
            >
              {t('contracts.confirm')}
            </Button>
          ) : null}
          {ORDER_PAYABLE_STATES.has(o.state) ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPayOrder(o)
                setPayErr(null)
              }}
              className="font-mono text-xs tabular-nums"
            >
              {t('contracts.recordPayment')}
            </Button>
          ) : null}
          {ORDER_ACTIONABLE_STATES.has(o.state) ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmCancel(o)}
              className="font-mono text-xs tabular-nums"
            >
              {t('contracts.cancel')}
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader titleKey="contracts.title" descriptionKey="contracts.description" />

      {/* Prepaid balance pool */}
      <TerminalCard title={t('contracts.balanceTitle')} subtitle={t('contracts.balanceSubtitle')} padded={true}>
        {balance.isLoading ? (
          <div className="font-mono text-xs tabular-nums text-enterprise-muted">{t('common.loading')}</div>
        ) : balance.isError ? (
          <ListError message={`${t('common.error')}: ${formatApiError(balance.error, String(balance.error))}`} onRetry={() => void balance.refetch()} />
        ) : bal === null ? (
          <div className="font-mono text-xs tabular-nums text-enterprise-muted">{t('contracts.balanceEmpty')}</div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-2xl font-semibold tabular-nums text-enterprise-text">
                {formatPrice(bal.balanceCents / 100, { locale })}
              </span>
              {bal.overdue ? (
                <Badge variant="outline" className="px-1.5 py-0">
                  <span className="text-enterprise-warning">{t('contracts.overdue')}</span>
                </Badge>
              ) : (
                <Badge variant="outline" className="px-1.5 py-0">
                  <span className={statePillTextClass(bal.state, 'balance')}>
                    {humanStateLabel(bal.state, { t: tr, domain: 'balance' }).label}
                  </span>
                </Badge>
              )}
              <Badge variant="outline" className="px-1.5 py-0">
                {bal.expiresAt ? t('contracts.balanceExpires', { date: formatDateLocale(bal.expiresAt, locale) }) : t('contracts.balanceNoExpiry')}
              </Badge>
              <CopyableId id={bal.id} />
            </div>
            {entries.isLoading ? (
              <div className="font-mono text-xs tabular-nums text-enterprise-muted">{t('common.loading')}</div>
            ) : (entries.data ?? []).length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full font-mono text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-enterprise-border text-left text-enterprise-muted">
                      <th className="py-2 pr-4 font-medium">{t('contracts.entries.direction')}</th>
                      <th className="py-2 pr-4 text-right font-medium">{t('contracts.entries.amount')}</th>
                      <th className="py-2 pr-4 font-medium">{t('contracts.entries.meterKey')}</th>
                      <th className="py-2 font-medium">{t('contracts.entries.at')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(entries.data ?? []).map((en) => (
                      <tr key={en.id} className="border-b border-enterprise-border/50 text-enterprise-muted">
                        <td className="py-1.5 pr-4">
                          {t(`contracts.entries.${en.direction}`)}
                        </td>
                        <td className={cn('py-1.5 pr-4 text-right', en.direction === 'credit' ? 'text-enterprise-success' : 'text-enterprise-text')}>
                          {en.direction === 'credit' ? '+' : '−'}{formatPrice(en.amountCents / 100, { locale })}
                        </td>
                        <td className="py-1.5 pr-4">{en.meterKey ?? '—'}</td>
                        <td className="py-1.5">{formatDateLocale(en.createdAt, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        )}
      </TerminalCard>

      {/* Create order */}
      <TerminalCard title={t('contracts.createTitle')} subtitle={t('contracts.createSubtitle')} padded={true}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="order-amount" className="font-mono text-xs tabular-nums tracking-wide">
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
              <Label htmlFor="order-plan" className="font-mono text-xs tabular-nums tracking-wide">
                {t('contracts.plan')}
              </Label>
              <Input
                id="order-plan"
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                maxLength={64}
                className="font-mono text-xs tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="order-period" className="font-mono text-xs tabular-nums tracking-wide">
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
                className="font-mono text-xs tabular-nums"
              />
              <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('contracts.periodDaysHint')}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="order-title-type" className="font-mono text-xs tabular-nums tracking-wide">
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
              <Label htmlFor="order-title" className="font-mono text-xs tabular-nums tracking-wide">
                {t('contracts.invoiceTitle')}
              </Label>
              <Input
                id="order-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                className="font-mono text-xs tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="order-tax" className="font-mono text-xs tabular-nums tracking-wide">
                {t('contracts.taxId')}
              </Label>
              <Input
                id="order-tax"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                maxLength={64}
                placeholder={titleType === 'company' ? t('contracts.taxIdRequired') : ''}
                className="font-mono text-xs tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="order-reservation" className="font-mono text-xs tabular-nums tracking-wide">
                {t('contracts.reservationId')}
              </Label>
              <Input
                id="order-reservation"
                value={reservationId}
                onChange={(e) => setReservationId(e.target.value)}
                maxLength={64}
                className="font-mono text-xs tabular-nums"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-3">
            {!createReady ? (
              <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('contracts.createRequiredHint')}</span>
            ) : null}
            <Button type="submit" loading={create.isPending} disabled={!createReady}>
              {t('contracts.createOrder')}
            </Button>
          </div>
          {createErr && <ListError message={createErr} className="mt-3" />}
        </form>
      </TerminalCard>

      {/* Record payment — shown when a confirmed order is selected */}
      {payOrder ? (
        <TerminalCard title={t('contracts.payTitle')} subtitle={t('contracts.paySubtitle')} padded={true}>
          <form onSubmit={handlePay} className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-enterprise-muted">
              <span>{t('contracts.payOrderLabel')}</span>
              <CopyableId id={payOrder.id} />
              <span className="text-enterprise-text">{formatPrice(payOrder.amountCents / 100, { locale })}</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pay-amount" className="font-mono text-xs tabular-nums tracking-wide">
                  {t('contracts.amountYuan')}
                </Label>
                <Input
                  id="pay-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={payAmountYuan}
                  onChange={(e) => setPayAmountYuan(e.target.value)}
                  className="font-mono text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-reference" className="font-mono text-xs tabular-nums tracking-wide">
                  {t('contracts.payReference')}
                </Label>
                <Input
                  id="pay-reference"
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  maxLength={255}
                  placeholder={t('contracts.payReferencePlaceholder')}
                  className="font-mono text-xs tabular-nums"
                />
                <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('contracts.payReferenceHint')}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" loading={pay.isPending} disabled={payCents === null || !payReference.trim()}>
                {t('contracts.paySubmit')}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPayOrder(null)
                  setPayErr(null)
                }}
              >
                {t('common.cancel')}
              </Button>
            </div>
            {payErr && <ListError message={payErr} className="mt-3" />}
          </form>
        </TerminalCard>
      ) : null}

      {/* Orders table */}
      <BlueprintGrid className="gap-px bg-enterprise-border">
        <BlueprintGridCell className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-xs font-medium tabular-nums tracking-wide text-enterprise-text">{t('contracts.listTitle')}</h2>
              <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('contracts.orderCount', { count: orderRows.length })}</span>
            </div>
          </div>

          {orders.isLoading ? (
            <div className="p-4 font-mono text-xs tabular-nums text-enterprise-muted">{t('common.loading')}</div>
          ) : orders.isError ? (
            <div className="p-4">
              <ListError message={`${t('common.error')}: ${formatApiError(orders.error, String(orders.error))}`} onRetry={() => void orders.refetch()} />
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
        </BlueprintGridCell>
      </BlueprintGrid>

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
    </div>
  )
}
