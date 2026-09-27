import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useToast } from '@/components/ui/toast'
import { claimLaunchGrant } from '@/lib/resources/acquisition'
import {
  beginLaunchGrantClaim,
  grantNotice,
  hasClaimedLaunchGrant,
  markLaunchGrantClaimed,
  readAcquisitionEntry,
  type AcquisitionEntry,
} from '@/lib/acquisition'

/**
 * Claims the org's ¥50 launch grant once, on the org's first authenticated
 * interaction (ADR-0037 decision 4 — the openapi wording). Renders nothing and
 * blocks nothing: it fires once per org per browser regardless of how the
 * session started (an arrival with no `acquisition:entry` marker — fresh
 * browser, API-created org — claims as channel 'unknown'), and is fully
 * silent on transport failure — signup success never depends on it, and a
 * refusal is a 200 decision that maps to a calm notice, never an error.
 *
 * The attempt is deliberately NOT cancelled on unmount: it owns no component
 * state, its completion is idempotent (one localStorage marker + one toast),
 * and a StrictMode double-mount would otherwise cancel the only attempt the
 * in-memory latch allows — losing the notice and the marker.
 */
export function LaunchGrantClaim() {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const { toast } = useToast()

  useEffect(() => {
    if (!activeOrgId) return
    if (hasClaimedLaunchGrant(activeOrgId)) return
    if (!beginLaunchGrantClaim(activeOrgId)) return
    const entry: AcquisitionEntry = readAcquisitionEntry() ?? { channel: 'unknown', source: null }

    void (async () => {
      try {
        const decision = await claimLaunchGrant(activeOrgId, entry)
        // Any definitive answer closes the org — a retry or refresh stays silent.
        markLaunchGrantClaimed(activeOrgId)
        const notice = grantNotice(decision.reason)
        if (!notice) return
        toast({
          variant: notice.variant,
          title: t(notice.titleKey),
          description: notice.descriptionKey ? t(notice.descriptionKey) : undefined,
        })
      } catch {
        // Transport failure: stay silent (no dialog, no error screen) and leave
        // the org unclaimed so a later visit can retry.
      }
    })()
  }, [activeOrgId, toast, t])

  return null
}
