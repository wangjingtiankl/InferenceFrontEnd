import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useToast } from '@/components/ui/toast'
import { bindReferral } from '@/lib/resources/acquisition'
import {
  beginReferralBind,
  clearReferralCode,
  hasBoundReferral,
  markReferralBound,
  pendingReferralCode,
  readAcquisitionEntry,
  referralNotice,
  type AcquisitionEntry,
} from '@/lib/acquisition'

export function ReferralBind() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const { toast } = useToast()

  useEffect(() => {
    if (!activeOrgId) return
    if (hasBoundReferral(activeOrgId)) return
    const code = pendingReferralCode()
    if (!code) return
    if (!beginReferralBind(activeOrgId)) return
    const entry: AcquisitionEntry = readAcquisitionEntry() ?? { channel: 'unknown', source: null }

    void (async () => {
      try {
        const decision = await bindReferral(activeOrgId, { code, channel: entry.channel, source: entry.source })
        markReferralBound(activeOrgId)
        clearReferralCode()
        const notice = referralNotice(decision.reason)
        if (!notice) return
        toast({
          variant: notice.variant,
          title: t(notice.titleKey),
          description: notice.descriptionKey ? t(notice.descriptionKey) : undefined,
        })
      } catch {
      }
    })()
  }, [activeOrgId, toast, t])

  return null
}
