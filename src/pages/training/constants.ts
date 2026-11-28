import type { TrainingJob } from '@/types/api'

export const METHOD_ORDER: Array<TrainingJob['method']> = ['lora', 'qlora']

export const MAX_TRAINABLE_BASE_PARAM_B = 16

export function isTrainableBase(detectionResult: unknown): boolean {
  const dr = detectionResult as { parameterCount?: unknown } | null | undefined
  return typeof dr?.parameterCount === 'number' && dr.parameterCount > 0 && dr.parameterCount <= MAX_TRAINABLE_BASE_PARAM_B
}
