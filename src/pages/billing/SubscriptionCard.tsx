import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { formatDateLocale } from '@/lib/unwrap'
import { Button } from '@/components/ui/button'
import { Badge, stateBadge } from '@/components/ui/badge'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { PricingRow } from '@/components/blueprint/PricingRow'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useSubscription } from './useSubscription'

/**
 * 订阅（支付宝收银台）— 两档 paid plan（PAYG ¥300/月、Committed ¥3,000/月，ADR-0028）。
 * provider+priceId 由 /observability/capabilities 的 payment slot 解析：真 provider
 * 优先，dev 后端只有 mock provider 时回落到 price_mock*；capabilities 未应答时按
 * alipay 处理（改动前的默认行为）。无生效订阅 → 升级行 +
 * 发起 checkout（成功后 assign 到收银台 url）；已生效 → 状态/周期 + 取消（ConfirmDialog）。
 * `?checkout=success` 回跳：轮询订阅（5s，上限 5 分钟）直到 active；`?checkout=cancel`：
 * info toast。支付宝会在回跳 url 上附加自己的参数 — 只判 `checkout=` 是否存在，不做精确匹配。
 */
export function SubscriptionCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const {
    activeOrgId,
    checkoutFlow,
    subscription,
    sub,
    subActive,
    canCheckout,
    checkout,
    cancel,
    confirmCancel,
    setConfirmCancel,
    pollExpired,
  } = useSubscription()

  if (!activeOrgId) return null

  const periodEndMs = sub?.currentPeriodEnd ? new Date(sub.currentPeriodEnd).getTime() : null
  const periodUntil =
    sub?.currentPeriodEnd && periodEndMs ? formatDateLocale(sub.currentPeriodEnd, locale) : '—'
  // The subscription row keeps status 'active' until the lapse sweep flips
  // it — an expired periodEnd is dead weight now, so render the picker
  // (renewal path) immediately rather than waiting for the sweep.
  const expired = periodEndMs != null && periodEndMs <= Date.now()
  const daysLeft = periodEndMs && !expired ? Math.ceil((periodEndMs - Date.now()) / 86_400_000) : null
  const renewablePlan = sub?.plan === 'payg' || sub?.plan === 'committed' ? sub.plan : null

  return (
    <BlueprintGrid>
      <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-sm font-semibold text-enterprise-text">
          {t('billing.subscription.title')}
        </div>
        {checkoutFlow === 'success' && !subActive ? (
          <div
            role="status"
            className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-raised px-4 py-2 text-sm text-enterprise-muted"
          >
            <span>{t('billing.subscription.checkoutPending')}</span>
            {pollExpired ? (
              <>
                <Button variant="outline" size="sm" onClick={() => void subscription.refetch()}>
                  {t('billing.subscription.refresh')}
                </Button>
                <span>{t('billing.subscription.pendingHint')}</span>
              </>
            ) : null}
          </div>
        ) : null}
        {subscription.isLoading ? (
          <div className="p-4">
            <ListSkeleton count={1} />
          </div>
        ) : subscription.isError ? (
          <div className="p-4">
            <ListError
              message={formatApiError(subscription.error, t('billing.failedToLoad'))}
              onRetry={subscription.refetch}
            />
          </div>
        ) : subActive && sub && !expired ? (
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Badge variant={sub.status === 'active' ? 'success' : stateBadge(sub.status)}>
              {t('billing.subscription.statusActive')}
            </Badge>
            <span className="text-sm font-medium text-enterprise-text">
              {sub.plan === 'payg' || sub.plan === 'committed' ? t(`billing.subscription.plans.${sub.plan}`) : sub.plan}
            </span>
            <span className="text-sm text-enterprise-muted">
              {t('billing.subscription.providerAlipay')}
            </span>
            <span className="text-sm text-enterprise-muted">
              {t('billing.subscription.periodUntil', { date: periodUntil })}
            </span>
            {daysLeft !== null ? (
              <span className="text-sm text-enterprise-muted">
                {t('billing.subscription.daysLeft', { days: daysLeft })}
              </span>
            ) : null}
            <div className="ml-auto flex items-center gap-2">
              {renewablePlan && canCheckout ? (
                <Button
                  size="sm"
                  loading={checkout.isPending && checkout.variables === renewablePlan}
                  disabled={checkout.isPending}
                  onClick={() => checkout.mutate(renewablePlan)}
                >
                  {t('billing.subscription.renew')}
                </Button>
              ) : null}
              <Button variant="outline" size="sm" onClick={() => setConfirmCancel(true)}>
                {t('billing.subscription.cancelSubscription')}
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <p className="px-4 pt-3 text-sm text-enterprise-muted">
              {t('billing.subscription.noSubscription')}
            </p>
            {(['payg', 'committed'] as const).map((plan) => (
              <div key={plan}>
                <PricingRow
                  title={t(`billing.subscription.plans.${plan}`)}
                  price={t(`billing.subscription.prices.${plan}`)}
                  badge={plan === 'payg' ? 'PAYG' : 'COMMITTED'}
                  className="bg-enterprise-surface hover:bg-enterprise-raised"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-enterprise-border bg-enterprise-raised px-3 py-2">
                  <span className="text-sm text-enterprise-muted">
                    {t('billing.subscription.cashierNote')}
                  </span>
                  <Button
                    size="sm"
                    loading={checkout.isPending && checkout.variables === plan}
                    disabled={checkout.isPending || !canCheckout}
                    aria-busy={(checkout.isPending && checkout.variables === plan) || undefined}
                    onClick={() => checkout.mutate(plan)}
                  >
                    {t('billing.subscription.cta')}
                  </Button>
                </div>
              </div>
            ))}
            {!canCheckout ? (
              <p className="border-t border-enterprise-border px-4 py-2 text-xs text-enterprise-muted">
                {t('billing.subscription.checkoutUnavailable')}
              </p>
            ) : null}
          </div>
        )}
        <ConfirmDialog
          open={confirmCancel}
          onOpenChange={setConfirmCancel}
          title={t('billing.subscription.cancelConfirmTitle')}
          description={t('billing.subscription.cancelConfirmBody')}
          confirmText={t('billing.subscription.cancelSubscription')}
          cancelText={t('common.cancel')}
          variant="destructive"
          loading={cancel.isPending}
          onConfirm={() => {
            if (sub) cancel.mutate()
          }}
        />
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
