import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, Check } from 'lucide-react'
import { useOrg } from '@/stores/org'
import { useLocale } from '@/stores/locale'
import { copyText, formatDateLocale } from '@/lib/unwrap'
import { useOrgQuery } from '@/lib/queries'
import { Button } from '@/components/ui/button'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { acquisitionKeys, fetchReferralState } from '@/lib/resources/acquisition'

/** ¥20 — the per-side referral reward (ADR-0042 decision 3). The amount is a
 *  programme constant, not a wire figure: the API reports STATE (pending /
 *  issued / voided + a count), the copy carries the price. */
const REFERRAL_REWARD_CENTS = 2_000

/**
 * 邀请奖励 — the org's own invite link plus its referral state (ADR-0042):
 * the invitee binds at signup, and once its first top-up has sat seven days
 * without a refund both sides get ¥20 of grant credit. The same block also
 * states the first-top-up match (up to ¥50, 90-day validity) so the wallet
 * page carries the whole deposit-gated offer in one place — grant credit is
 * never cash, never refundable, and lapses.
 */
export function ReferralCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const [copied, setCopied] = useState(false)
  const referral = useOrgQuery(acquisitionKeys.referral, (orgId) => fetchReferralState(orgId))

  if (!activeOrgId) return null

  // The invite code IS this org's id — the link is all the user ever shares.
  const inviteLink = `${window.location.origin}/?ref=${activeOrgId}`

  // Single clipboard entry point (unwrap.copyText) — the copied badge is set by
  // the copy's actual result, so a non-secure context (no navigator.clipboard)
  // falls back instead of failing silently behind the catch.
  const copyInvite = async () => {
    if (await copyText(inviteLink)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    }
  }

  const state = referral.data
  const rewardYuan = REFERRAL_REWARD_CENTS / 100

  return (
    <BlueprintGrid>
      <BlueprintGridCell className="p-0 border border-enterprise-border bg-enterprise-surface">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3 text-sm font-semibold text-enterprise-text">
          {t('billing.referral.title')}
        </div>
        <div className="px-4 py-3">
          <p className="text-xs text-enterprise-muted">{t('billing.referral.description', { amount: rewardYuan })}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate border border-enterprise-border bg-enterprise-raised px-2 py-1.5 font-mono text-xs text-enterprise-muted">
              {inviteLink}
            </code>
            <Button variant="outline" size="sm" onClick={() => void copyInvite()}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? t('billing.referral.copied') : t('billing.referral.copy')}
            </Button>
          </div>
          {state?.inviterRewardCount ? (
            <p className="mt-2 text-xs text-enterprise-muted">
              {t('billing.referral.earned', { amount: state.inviterRewardCount * rewardYuan, count: state.inviterRewardCount })}
            </p>
          ) : null}
          {state?.reward?.state === 'pending' && state.reward.eligibleAt ? (
            <p className="mt-2 text-xs text-enterprise-muted">
              {t('billing.referral.rewardPending', { date: formatDateLocale(new Date(state.reward.eligibleAt), locale), amount: rewardYuan })}
            </p>
          ) : state?.reward?.state === 'issued' ? (
            <p className="mt-2 text-xs text-enterprise-muted">{t('billing.referral.rewardIssued', { amount: rewardYuan })}</p>
          ) : state?.reward?.state === 'voided' ? (
            <p className="mt-2 text-xs text-enterprise-muted">{t('billing.referral.rewardVoided')}</p>
          ) : state?.inviterOrgId ? (
            <p className="mt-2 text-xs text-enterprise-muted">{t('billing.referral.boundNote', { amount: rewardYuan })}</p>
          ) : null}
          <p className="mt-2 border-t border-enterprise-border pt-2 text-xs text-enterprise-muted">
            {t('billing.referral.firstTopupNote')}
          </p>
        </div>
      </BlueprintGridCell>
    </BlueprintGrid>
  )
}
