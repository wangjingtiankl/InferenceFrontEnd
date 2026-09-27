import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { formatApiError } from '@/lib/api'
import { formatPrice } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { ListSkeleton, ListError } from '@/components/ui/list-row'
import { useWallet, TOPUP_MIN_CENTS, TOPUP_MAX_CENTS } from './useWallet'

/** Fixed top-up tiers (CNY) — custom amounts ride the same checkout. */
const TOPUP_TIERS = [50, 100, 500] as const
/** Below this the card nudges a top-up (¥20). */
const LOW_BALANCE_CENTS = 2_000

/**
 * 用量钱包（PAYG prepaid）— the org's pooled prepaid balance that metered
 * usage draws down, and the only funding instrument on the customer side
 * (no subscription, no platform fee). The balance IS the spending cap
 * (ADR-0036): consumption stops at zero — no overdraft, no receivables.
 * Fixed tiers + a custom amount both land on the same Alipay cashier.
 *
 * The platform GRANT (ADR-0037) is rendered as its own line beside the paid
 * balance — spent first, lapsing if unused — never blended into it: a single
 * blended figure would hide the expiry.
 */
export function WalletCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const cny = (cents: number) => formatPrice(cents / 100, { locale })
  const { activeOrgId, topupFlow, topupPrefill, balance, balanceCents, grantCents, runwayHours, topup, customYuan, setCustomYuan, customCents, pollExpired, refetch } =
    useWallet()

  if (!activeOrgId) return null

  // 赠送额度先于充值余额抵扣，所以“余额不足”看的是可用总额 —— 否则手里有赠送
  // 额度却弹出充值提醒，是把两个账本混在一起误导人。
  const low = balanceCents != null && balanceCents + grantCents < LOW_BALANCE_CENTS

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
            {/* 赠送额度独立一行：它是平台赠予、先用先抵扣、未用完会过期，混进充值
                余额会把到期这件事藏起来（ADR-0037 决策 6）。到账日期后端不下发，
                所以这里只说到期、不编日期。 */}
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
            {/* §8.1: the low-balance warning is the retention surface — runway
                is hours-left-at-current-burn off the pooled ledger's debits
                (covers inference/training/storage/eval alike), paired with the
                top-up CTA below. No burn in the window → no runway claim. */}
            {runwayHours != null ? (
              <p className="mt-1 text-xs text-enterprise-muted">
                {runwayHours < 72
                  ? t('billing.wallet.runwayHours', { hours: Math.floor(runwayHours) })
                  : t('billing.wallet.runwayDays', { days: Math.floor(runwayHours / 24) })}
              </p>
            ) : null}
            {/* The reminder's action landing here: say where the amount came
                from and what was done to it, then leave the payment itself to
                the customer's click — nothing is ever charged from a link. */}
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
