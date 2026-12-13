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

export const BENCHMARK_PROOFS: ReadonlyArray<{
  scenarioKey: string
  modelKey: string
  metricKey: string
  deliverableKey: string
}> = [
  { scenarioKey: 'b1Scenario', modelKey: 'b1Model', metricKey: 'b1Metric', deliverableKey: 'b1Deliverable' },
  { scenarioKey: 'b2Scenario', modelKey: 'b2Model', metricKey: 'b2Metric', deliverableKey: 'b2Deliverable' },
  { scenarioKey: 'b3Scenario', modelKey: 'b3Model', metricKey: 'b3Metric', deliverableKey: 'b3Deliverable' },
]

export const DELIVERY_RECORDS: ReadonlyArray<{
  roleKey: string
  specKey: string
  summaryKey: string
  metricKey: string
  handoverKey: string
}> = [
  { roleKey: 'r1Role', specKey: 'r1Spec', summaryKey: 'r1Summary', metricKey: 'r1Metric', handoverKey: 'r1Handover' },
  { roleKey: 'r2Role', specKey: 'r2Spec', summaryKey: 'r2Summary', metricKey: 'r2Metric', handoverKey: 'r2Handover' },
  { roleKey: 'r3Role', specKey: 'r3Spec', summaryKey: 'r3Summary', metricKey: 'r3Metric', handoverKey: 'r3Handover' },
]

export const DELIVERABLE_ARTIFACTS: ReadonlyArray<{ fileKey: string; descKey: string }> = [
  { fileKey: 'a1File', descKey: 'a1Desc' },
  { fileKey: 'a2File', descKey: 'a2Desc' },
  { fileKey: 'a3File', descKey: 'a3Desc' },
]

export const HEAD_FONT = 'var(--font-head)'

export const LANDING_SECTIONS = ['mechanism', 'sovereignty', 'compare', 'pricing', 'faq'] as const

export type LandingSectionId = (typeof LANDING_SECTIONS)[number]

export function sectionIndex(id: LandingSectionId): string {
  return String(LANDING_SECTIONS.indexOf(id) + 1).padStart(2, '0')
}
