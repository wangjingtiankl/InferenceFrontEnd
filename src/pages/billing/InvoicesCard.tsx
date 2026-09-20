import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { formatDateLocale } from '@/lib/unwrap'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { EmptyState } from '@/components/ui/empty-state'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { CopyableId } from '@/components/CopyableId'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { ReceiptText } from 'lucide-react'
import type { Invoice, InvoiceStatus } from '@/lib/resources/invoices'
import { useInvoiceRequest } from './useInvoiceRequest'

// ── 发票（invoice requests）— product invoicing module /billing/invoice-requests ──
// v1 是「粘贴订单号」UX：支付宝账单里的商户订单号（out_trade_no）是唯一凭据 — 后端没有
// 交易历史端点。amountCents/invoiceNumber 由后台人工开具时回填，开具前显示 —。
// Status badge palette — existing Badge variants only (no new state colors).

const INVOICE_STATUS_VARIANT: Record<InvoiceStatus, 'info' | 'success' | 'secondary'> = {
  requested: 'info',
  issued: 'success',
  voided: 'secondary',
}

export function InvoicesCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cnyFmt = useMemo(() => new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }), [locale])
  const {
    list,
    invoices,
    outTradeNo,
    setOutTradeNo,
    titleType,
    setTitleType,
    title,
    setTitle,
    taxId,
    setTaxId,
    requestErr,
    request,
    canSubmit,
    handleSubmit,
  } = useInvoiceRequest()

  const columns: Column<Invoice>[] = [
    {
      id: 'status',
      header: t('invoices.table.status'),
      cell: (inv) => (
        <Badge variant={INVOICE_STATUS_VARIANT[inv.status] ?? 'secondary'} className="px-1.5 py-0">
          {t(`invoices.status.${inv.status}`, { defaultValue: inv.status })}
        </Badge>
      ),
    },
    {
      id: 'title',
      header: t('invoices.table.title'),
      cell: (inv) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-enterprise-text">{inv.title}</span>
          <Badge variant="outline" className="px-1.5 py-0">
            {t(inv.titleType === 'company' ? 'invoices.titleTypeCompany' : 'invoices.titleTypePersonal')}
          </Badge>
        </div>
      ),
    },
    {
      id: 'outTradeNo',
      header: t('invoices.table.outTradeNo'),
      // outTradeNo/orderId are XOR on the wire — the column shows whichever
      // obligation the invoice was requested against.
      cell: (inv) => {
        const obligation = inv.outTradeNo ?? inv.orderId
        return obligation ? <CopyableId id={obligation} middle /> : <span className="text-enterprise-muted">—</span>
      },
    },
    {
      id: 'amount',
      header: t('invoices.table.amount'),
      cell: (inv) => (
        <span className="text-enterprise-muted">
          {inv.amountCents != null ? cnyFmt.format(inv.amountCents / 100) : '—'}
        </span>
      ),
    },
    {
      id: 'invoiceNumber',
      header: t('invoices.table.invoiceNumber'),
      cell: (inv) => <span className="text-enterprise-muted">{inv.invoiceNumber ?? '—'}</span>,
    },
    {
      id: 'createdAt',
      header: t('invoices.table.createdAt'),
      cell: (inv) => {
        const created = (() => {
          try {
            return formatDateLocale(inv.createdAt, locale)
          } catch {
            return inv.createdAt
          }
        })()
        return <span className="text-enterprise-muted">{created}</span>
      },
    },
  ]

  return (
    <div className="space-y-6">
      {/* Invoice request list */}
      <BlueprintGrid className="gap-px bg-enterprise-border">
        <BlueprintGridCell className="p-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <ReceiptText className="h-4 w-4 text-enterprise-muted" aria-hidden="true" />
            <h2 className="font-mono text-xs font-medium tabular-nums tracking-wide text-enterprise-text">{t('invoices.listTitle')}</h2>
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">
              {t('invoices.invoiceCount', { count: formatCount(invoices.length, locale) })}
            </span>
          </div>
          {list.isLoading ? (
            <div className="p-4">
              <ListSkeleton count={1} />
            </div>
          ) : list.isError ? (
            <div className="p-4">
              <ListError
                message={`${t('common.error')}: ${formatApiError(list.error, String(list.error))}`}
                onRetry={() => void list.refetch()}
              />
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-4">
              <EmptyState
                illustration="generic"
                title={t('invoices.emptyTitle')}
                description={t('invoices.emptyHint')}
              />
            </div>
          ) : (
            <div className="p-4">
              <Table<Invoice>
                caption={t('invoices.listTitle')}
                ariaLabel={t('invoices.listTitle')}
                columns={columns}
                data={invoices}
                density="compact"
                getRowId={(row) => row.id}
                emptyText={t('invoices.emptyTitle')}
              />
            </div>
          )}
          <div className="border-t border-enterprise-border bg-enterprise-raised px-3 py-2 font-mono text-xs tabular-nums text-enterprise-muted">
            {t('invoices.listDesc')}
          </div>
        </BlueprintGridCell>
      </BlueprintGrid>

      {/* Request form — paste-the-order-number UX (out_trade_no from the Alipay bill) */}
      <TerminalCard title={t('invoices.formTitle')} subtitle={t('invoices.formSubtitle')} padded={true}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="invoice-out-trade-no" className="font-mono text-xs tabular-nums tracking-wide">
              {t('invoices.outTradeNoLabel')}
            </Label>
            <Input
              id="invoice-out-trade-no"
              value={outTradeNo}
              onChange={(e) => setOutTradeNo(e.target.value)}
              placeholder={t('invoices.outTradeNoPlaceholder')}
              maxLength={64}
              required
              className="font-mono text-xs tabular-nums"
            />
            <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('invoices.outTradeNoHelp')}</p>
          </div>

          <div className="space-y-1.5">
            <Label className="font-mono text-xs tabular-nums tracking-wide">{t('invoices.titleTypeLabel')}</Label>
            <div className="flex items-center gap-1 border border-enterprise-border bg-enterprise-raised p-1" role="group" aria-label={t('invoices.titleTypeLabel')}>
              {(['personal', 'company'] as const).map((tt) => (
                <button
                  key={tt}
                  type="button"
                  aria-pressed={titleType === tt}
                  onClick={() => setTitleType(tt)}
                  className={
                    titleType === tt
                      ? 'bg-enterprise-indigo px-3 py-1 font-mono text-sm tabular-nums font-medium text-enterprise-text'
                      : 'px-3 py-1 font-mono text-sm tabular-nums font-medium text-enterprise-muted hover:bg-enterprise-surface hover:text-enterprise-text'
                  }
                >
                  {tt === 'personal' ? t('invoices.titleTypePersonal') : t('invoices.titleTypeCompany')}
                </button>
              ))}
            </div>
            <p className="font-mono text-xs tabular-nums text-enterprise-muted">
              {titleType === 'personal' ? t('invoices.titleTypePersonalHint') : t('invoices.titleTypeCompanyHint')}
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="invoice-title" className="font-mono text-xs tabular-nums tracking-wide">
                {t('invoices.titleLabel')}
              </Label>
              <Input
                id="invoice-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={titleType === 'company' ? t('invoices.titlePlaceholderCompany') : t('invoices.titlePlaceholderPersonal')}
                maxLength={120}
                required
                className="font-mono text-xs tabular-nums"
              />
            </div>
            {titleType === 'company' ? (
              <div className="space-y-1.5">
                <Label htmlFor="invoice-tax-id" className="font-mono text-xs tabular-nums tracking-wide">
                  {t('invoices.taxIdLabel')}
                </Label>
                <Input
                  id="invoice-tax-id"
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  placeholder={t('invoices.taxIdPlaceholder')}
                  maxLength={32}
                  required
                  className="font-mono text-xs tabular-nums"
                />
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-end">
            <Button type="submit" loading={request.isPending} disabled={!canSubmit} aria-busy={request.isPending || undefined}>
              {request.isPending ? t('invoices.submitting') : t('invoices.submit')}
            </Button>
          </div>
          {requestErr && <ListError message={requestErr} />}
        </form>
      </TerminalCard>
    </div>
  )
}
