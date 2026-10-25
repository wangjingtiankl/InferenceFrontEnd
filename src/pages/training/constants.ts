import type { TrainingJob } from '@/types/api'

// ADR-0045 decision 8: training is LoRA/QLoRA only — the picker's whole list.
// History rows may still carry sft/dpo/full_ft/ppo (training.methods.* stays).
export const METHOD_ORDER: Array<TrainingJob['method']> = ['lora', 'qlora']

/** Wire parameterCount is in BILLIONS (openapi example `7` = 7B; detection
 *  derives it from the checkpoint's own tensor shapes). ADR-0071: trainable
 *  bases are ≤16B — the bound the 48G card's LoRA/bf16 fit derives. */
export const MAX_TRAINABLE_BASE_PARAM_B = 16

/** ADR-0045 base admission: detection must exist and state a positive param
 *  count — missing detection hides the version rather than guessing VRAM. */
export function isTrainableBase(detectionResult: unknown): boolean {
  const dr = detectionResult as { parameterCount?: unknown } | null | undefined
  return typeof dr?.parameterCount === 'number' && dr.parameterCount > 0 && dr.parameterCount <= MAX_TRAINABLE_BASE_PARAM_B
}
