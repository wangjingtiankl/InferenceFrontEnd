import type { PublicTier } from '@/lib/publicRateCard'

export type ContactInquiry = {
  modelSizeB: number
  contextTokens: number
  peakConcurrency: number
  tier: PublicTier
}

export const USE_CASES: ReadonlyArray<{ tagKey: string; titleKey: string; descKey: string; footKey: string; inKey: string; outKey: string }> = [
  { tagKey: 'uc5Tag', titleKey: 'uc5Title', descKey: 'uc5Desc', footKey: 'uc5Foot', inKey: 'uc5In', outKey: 'uc5Out' },
  { tagKey: 'uc1Tag', titleKey: 'uc1Title', descKey: 'uc1Desc', footKey: 'uc1Foot', inKey: 'uc1In', outKey: 'uc1Out' },
  { tagKey: 'uc2Tag', titleKey: 'uc2Title', descKey: 'uc2Desc', footKey: 'uc2Foot', inKey: 'uc2In', outKey: 'uc2Out' },
  { tagKey: 'uc3Tag', titleKey: 'uc3Title', descKey: 'uc3Desc', footKey: 'uc3Foot', inKey: 'uc3In', outKey: 'uc3Out' },
  { tagKey: 'uc4Tag', titleKey: 'uc4Title', descKey: 'uc4Desc', footKey: 'uc4Foot', inKey: 'uc4In', outKey: 'uc4Out' },
  { tagKey: 'uc6Tag', titleKey: 'uc6Title', descKey: 'uc6Desc', footKey: 'uc6Foot', inKey: 'uc6In', outKey: 'uc6Out' },
]

export const HEAD_FONT = 'var(--font-head)'

export const LANDING_SECTIONS = ['mechanism', 'sovereignty', 'compare', 'pricing', 'faq'] as const

export type LandingSectionId = (typeof LANDING_SECTIONS)[number]

export function sectionIndex(id: LandingSectionId): string {
  return String(LANDING_SECTIONS.indexOf(id) + 1).padStart(2, '0')
}
