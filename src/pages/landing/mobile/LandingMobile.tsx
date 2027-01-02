import { useEffect, useState } from 'react'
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
  const [trialVisible, setTrialVisible] = useState(false)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const el = document.getElementById('trial-budget')
      if (!el) return
      const rect = el.getBoundingClientRect()
      setTrialVisible(rect.top < window.innerHeight && rect.bottom > 160)
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
  const [selection, setSelection] = useState<{ modelSizeB: number; tier: PublicTier }>(() => ({
    modelSizeB: publicTableStartingRow()?.workload.modelSizeB ?? publicSizeIntervals().find(item => item.prices.length > 0)?.maxSizeB ?? 7,
    tier: 'day',
  }))
  return <>
    <MobilePricing onOpenContact={actions.onOpenContact} onSelectionChange={(modelSizeB, tier) => setSelection({ modelSizeB, tier })} />
    <MobileCompare />
    <MobileFaq />
    <MobileBottomDock {...actions} visible={active === 'pricing' && !trialVisible} selectedPricing={selection} />
  </>
}

