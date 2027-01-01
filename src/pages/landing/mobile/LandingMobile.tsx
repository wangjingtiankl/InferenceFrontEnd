import { useState } from 'react'
import { publicSizeIntervals, publicTableStartingRow, type PublicTier } from '@/lib/publicRateCard'
import { PAGE_SECTIONS, type ContactInquiry } from '../content'
import { useActiveSection } from '../chrome'
import { MobileBottomDock } from './MobilePrimitives'
import { MobilePricing } from './MobilePricing'
import { MobileCompare } from './MobileCompare'
import { MobileFaq } from './MobileFaq'

type Actions = {
  onWatchDemo: () => void
  onOpenContact: (inquiry?: ContactInquiry) => void
}


export function MobilePricingPage(actions: Actions) {
  const active = useActiveSection(PAGE_SECTIONS['/pricing'])
  const [selection, setSelection] = useState<{ modelSizeB: number; tier: PublicTier }>(() => ({
    modelSizeB: publicTableStartingRow()?.workload.modelSizeB ?? publicSizeIntervals().find(item => item.prices.length > 0)?.maxSizeB ?? 7,
    tier: 'day',
  }))
  return <>
    <MobilePricing onOpenContact={actions.onOpenContact} onSelectionChange={(modelSizeB, tier) => setSelection({ modelSizeB, tier })} />
    <MobileCompare />
    <MobileFaq />
    <MobileBottomDock {...actions} visible={active === 'pricing'} selectedPricing={selection} />
  </>
}

