// Contracts row actions — extracted from Contracts.tsx (file-length ceiling).
// Draft PREPAY → self-serve cashier (gh #199); confirmed/settled → invoice
// application; actionable states → cancel. TERMS drafts get the operator hint.
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import type { ContractOrder } from '@/lib/resources/contracts'
import { ORDER_ACTIONABLE_STATES } from '@/lib/states'

export function OrderActions({
  order,
  invoiced,
  paying,
  invoicing,
  onPay,
  onInvoice,
  onCancel,
}: {
  order: ContractOrder
  invoiced: boolean
  paying: boolean
  invoicing: boolean
  onPay: (orderId: string) => void
  onInvoice: (orderId: string) => void
  onCancel: (order: ContractOrder) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center justify-end gap-2">
      {order.state === 'draft' ? (
        order.settlementPeriodDays === null ? (
          <>
            <Button variant="secondary" size="sm" onClick={() => onPay(order.id)} disabled={paying} className="text-xs">
              {t('contracts.payNow')}
            </Button>
            <span className="text-xs text-enterprise-muted">{t('contracts.payHintPrepay')}</span>
          </>
        ) : (
          <span className="text-xs text-enterprise-muted">{t('contracts.operatorActionHint')}</span>
        )
      ) : null}
      {(order.state === 'confirmed' || order.state === 'settled') && !invoiced ? (
        <Button variant="outline" size="sm" onClick={() => onInvoice(order.id)} disabled={invoicing} className="text-xs">
          {t('contracts.requestInvoice')}
        </Button>
      ) : null}
      {ORDER_ACTIONABLE_STATES.has(order.state) ? (
        <Button variant="outline" size="sm" onClick={() => onCancel(order)} className="text-xs">
          {t('contracts.cancel')}
        </Button>
      ) : null}
    </div>
  )
}
