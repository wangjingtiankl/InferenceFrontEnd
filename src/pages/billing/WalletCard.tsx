import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { formatPrice } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { useWallet, TOPUP_MIN_CENTS, TOPUP_MAX_CENTS } from './useWallet'
import { isLowBalanceCents } from '@/lib/lowBalance'

const TOPUP_TIERS = [50, 100, 500] as const

export function WalletCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cny = (cents: number) => formatPrice(cents / 100, { locale })
  const { activeOrgId, topupFlow, topupPrefill, balance, balanceCents, grantCents, runwayHours, topup, customYuan, setCustomYuan, customCents, pollExpired, refetch } =
    useWallet()

  if (!activeOrgId) return null

  const low = isLowBalanceCents(balanceCents)
  const crediting = topupFlow === 'success' && !pollExpired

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
            </div>
            {grantCents > 0 ? (
              <div className="mt-2 border-t border-enterprise-border pt-2">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-mono text-sm font-medium tabular-nums text-enterprise-text">
                    {cny(grantCents)}
                  </span>
                  <span className="text-sm text-enterprise-muted">{t('billing.wallet.grantLabel')}</span>
                </div>
                <p className="mt-0.5 text-xs text-enterprise-muted">{t('billing.wallet.grantNote')}</p>
              </div>
            ) : null}
            <p className="mt-1 text-xs text-enterprise-muted">{t('billing.wallet.description')}</p>
            {runwayHours != null ? (
              <p className="mt-1 text-xs text-enterprise-muted">
                {runwayHours < 72
                  ? t('billing.wallet.runwayHours', { hours: Math.floor(runwayHours) })
                  : t('billing.wallet.runwayDays', { days: Math.floor(runwayHours / 24) })}
              </p>
            ) : null}
            {topupPrefill ? (
              <div role="status" className="mt-2 text-xs text-enterprise-muted">
                <span>{t('billing.wallet.topupPrefillNote', { amount: cny(topupPrefill.cents) })}</span>
                {topupPrefill.clamped ? (
                  <span className="text-enterprise-warning">
                    {' '}
                    {t('billing.wallet.topupPrefillClamped', {
                      requested: cny(topupPrefill.requestedCents),
                      min: cny(TOPUP_MIN_CENTS),
                      max: cny(TOPUP_MAX_CENTS),
                    })}
                  </span>
                ) : null}
              </div>
            ) : null}
            <div id="billing-wallet-topup" tabIndex={-1} className="mt-3 flex scroll-mt-24 flex-wrap items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              {TOPUP_TIERS.map((yuan) => (
                <Button
                  key={yuan}
                  variant="outline"
                  size="sm"
                  loading={topup.isPending && topup.variables === yuan * 100}
                  disabled={topup.isPending || crediting}
                  onClick={() => topup.mutate(yuan * 100)}
                >
                  {t('billing.wallet.topupTier', { amount: yuan })}
                </Button>
              ))}
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={TOPUP_MIN_CENTS / 100}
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
                  disabled={topup.isPending || customCents == null || crediting}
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
