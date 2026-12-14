import type { PublicTier } from '@/lib/publicRateCard'

export type ContactInquiry = {
  modelSizeB: number
  contextTokens: number
  peakConcurrency: number
  tier: PublicTier
}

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
