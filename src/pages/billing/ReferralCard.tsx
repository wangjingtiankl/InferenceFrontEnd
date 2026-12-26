import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useLocale } from '@/stores/locale'
import { formatDateLocale } from '@/lib/unwrap'
import { useOrgQuery } from '@/lib/queries'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { acquisitionKeys, fetchReferralState } from '@/lib/resources/acquisition'

const REFERRAL_REWARD_CENTS = 2_000

export function ReferralCard() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const referral = useOrgQuery(acquisitionKeys.referral, (orgId) => fetchReferralState(orgId))

  if (!activeOrgId) return null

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
