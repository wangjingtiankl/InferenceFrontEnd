import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { useWallet } from './useWallet'

/** Fixed top-up tiers (CNY) — custom amounts ride the same checkout. */
const TOPUP_TIERS = [50, 100, 500] as const
/** Below this the card nudges a top-up (¥20 — a sliver above the ¥10 grace). */
const LOW_BALANCE_CENTS = 2_000

/**
 * 用量钱包（PAYG prepaid）— the org's pooled prepaid balance that metered
 * usage draws down. Distinct from the monthly subscription (platform fee):
 * no balance → consumption rides a small overdraft grace then hard-stops.
 * Fixed tiers + a custom amount both land on the same Alipay cashier.
 */
export function WalletCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cny = (cents: number) =>
    new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-US', {
      style: 'currency',
      currency: 'CNY',
      currencyDisplay: 'narrowSymbol',
    }).format(cents / 100)
  const { activeOrgId, topupFlow, balance, balanceCents, receivableCents, topup, customYuan, setCustomYuan, customCents, pollExpired, refetch } =
    useWallet()

  if (!activeOrgId) return null

  const low = balanceCents != null && balanceCents < LOW_BALANCE_CENTS

  return (
    <BlueprintGrid>
      <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-sm font-semibold text-enterprise-text">
          {t('billing.wallet.title')}
        </div>
        {topupFlow === 'success' ? (
          <div
            role="status"
            className="flex flex-wrap items-center gap-2 border-b border-enterprise-border bg-enterprise-raised px-4 py-2 text-sm text-enterprise-muted"
          >
            <span>{t('billing.wallet.crediting')}</span>
            {pollExpired ? (
              <>
                <Button variant="outline" size="sm" onClick={() => void refetch()}>
                  {t('billing.wallet.refresh')}
                </Button>
                <span>{t('billing.wallet.creditingHint')}</span>
              </>
            ) : null}
          </div>
        ) : null}
        {balance.isLoading ? (
          <div className="p-4">
            <ListSkeleton count={1} />
          </div>
        ) : balance.isError ? (
          <div className="p-4">
            <ListError message={formatApiError(balance.error, t('billing.failedToLoad'))} onRetry={balance.refetch} />
          </div>
        ) : (
          <div className="px-4 py-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-2xl font-semibold tabular-nums text-enterprise-text">
                {cny(balanceCents ?? 0)}
              </span>
              <span className="text-sm text-enterprise-muted">{t('billing.wallet.balanceLabel')}</span>
              {low ? (
                <span className="text-sm text-enterprise-warning">{t('billing.wallet.lowBalance')}</span>
              ) : null}
              {receivableCents > 0 ? (
                <span className="text-sm text-enterprise-danger">
                  {t('billing.wallet.outstanding', { amount: cny(receivableCents) })}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-enterprise-muted">{t('billing.wallet.description')}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {TOPUP_TIERS.map((yuan) => (
                <Button
                  key={yuan}
                  variant="outline"
                  size="sm"
                  loading={topup.isPending && topup.variables === yuan * 100}
                  disabled={topup.isPending}
                  onClick={() => topup.mutate(yuan * 100)}
                >
                  {t('billing.wallet.topupTier', { amount: yuan })}
                </Button>
              ))}
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={10}
                  step="1"
                  inputMode="decimal"
                  placeholder={t('billing.wallet.customPlaceholder')}
                  value={customYuan}
                  onChange={(e) => setCustomYuan(e.target.value)}
                  className="w-32 font-mono text-sm tabular-nums"
                  aria-label={t('billing.wallet.customAriaLabel')}
                />
                <Button
                  size="sm"
                  loading={topup.isPending && topup.variables === customCents}
                  disabled={topup.isPending || customCents == null}
                  onClick={() => {
                    if (customCents != null) topup.mutate(customCents)
                  }}
                >
                  {t('billing.wallet.topupCustom')}
                </Button>
              </div>
            </div>
            {customYuan !== '' && customCents == null ? (
              <p className="mt-1 text-xs text-enterprise-danger" role="alert">
                {t('billing.wallet.customRange')}
              </p>
            ) : null}
          </div>
        )}
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
