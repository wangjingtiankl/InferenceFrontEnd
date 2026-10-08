import type { TrainingJob } from '@/types/api'

export const FALLBACK_GPU_TYPES = ['A100-80G', 'A100-40G', 'V100-32G', 'T4-16G'] as const

// ADR-0045 decision 8: training is LoRA/QLoRA only — the picker's whole list.
// History rows may still carry sft/dpo/full_ft/ppo (training.methods.* stays).
export const METHOD_ORDER: Array<TrainingJob['method']> = ['lora', 'qlora']

export const RECOMMENDED_GPUS: Record<string, string[]> = {
  lora: ['A100-40G', 'V100-32G'],
  qlora: ['T4-16G', 'V100-32G'],
}

/** Wire parameterCount is in BILLIONS (openapi example `7` = 7B; detection
 *  derives totalWeightBytes / 2e9). ADR-0045: trainable bases are ≤14B. */
export const MAX_TRAINABLE_BASE_PARAM_B = 14

/** ADR-0045 base admission: detection must exist and state a positive param
 *  count — missing detection hides the version rather than guessing VRAM. */
export function isTrainableBase(detectionResult: unknown): boolean {
  const dr = detectionResult as { parameterCount?: unknown } | null | undefined
  return typeof dr?.parameterCount === 'number' && dr.parameterCount > 0 && dr.parameterCount <= MAX_TRAINABLE_BASE_PARAM_B
}

export function clampGpuCount(v: unknown): number {
  const n = Math.floor(Number(v) || 1)
  return Math.max(1, Math.min(32, n))
}
