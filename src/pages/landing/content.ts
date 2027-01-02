import type { PublicTier } from '@/lib/publicRateCard'

export type DeliveryTrack = 'undecided' | 'cloudDedicated' | 'managedHandover' | 'selfServe' | 'privateLicense'

export type ContactInquiry = {
  task?: string
  intent?: 'trial' | 'hosting'
  budgetSummary?: string
  modelSizeB?: number
  contextTokens?: number
  peakConcurrency?: number
  tier?: PublicTier
  track?: DeliveryTrack
}

export const BENCHMARK_PROOFS: ReadonlyArray<{
  tabKey: string
  scenarioKey: string
  modelKey: string
  metricKey: string
  deliverableKey: string
}> = [
  { tabKey: 'b1Tab', scenarioKey: 'b1Scenario', modelKey: 'b1Model', metricKey: 'b1Metric', deliverableKey: 'b1Deliverable' },
  { tabKey: 'b2Tab', scenarioKey: 'b2Scenario', modelKey: 'b2Model', metricKey: 'b2Metric', deliverableKey: 'b2Deliverable' },
  { tabKey: 'b3Tab', scenarioKey: 'b3Scenario', modelKey: 'b3Model', metricKey: 'b3Metric', deliverableKey: 'b3Deliverable' },
]

export const DELIVERABLE_ARTIFACTS: ReadonlyArray<{ roleKey: string; fileKey: string; descKey: string }> = [
  { roleKey: 'a2Role', fileKey: 'a2File', descKey: 'a2Desc' },
  { roleKey: 'a1Role', fileKey: 'a1File', descKey: 'a1Desc' },
  { roleKey: 'a3Role', fileKey: 'a3File', descKey: 'a3Desc' },
  { roleKey: 'a4Role', fileKey: 'a4File', descKey: 'a4Desc' },
]

export const LANDING_SECTIONS = ['mechanism', 'sovereignty', 'compare', 'pricing', 'delivery', 'faq'] as const

export const PAGE_SECTIONS = {
  '/product': ['mechanism'],
  '/pricing': ['pricing', 'compare', 'faq'],
  '/enterprise': ['delivery', 'sovereignty'],
} as const

export type LandingSectionId = (typeof PAGE_SECTIONS)[keyof typeof PAGE_SECTIONS][number]

export function sectionIndex(id: LandingSectionId): string {
  const sections = Object.values<readonly LandingSectionId[]>(PAGE_SECTIONS).find(group => group.includes(id))!
  return String(sections.indexOf(id) + 1).padStart(2, '0')
}
