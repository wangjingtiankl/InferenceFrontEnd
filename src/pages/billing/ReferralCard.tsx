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

const REFERRAL_REWARD_CENTS = 2_000

export function ReferralCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const [copied, setCopied] = useState(false)
  const referral = useOrgQuery(acquisitionKeys.referral, (orgId) => fetchReferralState(orgId))

  if (!activeOrgId) return null

  const inviteLink = `${window.location.origin}/?ref=${activeOrgId}`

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
