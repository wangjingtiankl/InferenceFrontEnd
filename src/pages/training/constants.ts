import type { TrainingJob } from '@/types/api'
import type { TrainingState } from '@/lib/states'

// Cancel-able window — TRAINING_ACTIVE_STATES minus the no-return tail
// (finalizing is already committing output; cancelling is the request itself).
// states.ts 未暴露该角色集，列表与详情共用这份。
export const TRAINING_CANCELLABLE_STATES: ReadonlySet<TrainingState> = new Set<TrainingState>([
  'queued',
  'provisioning',
  'initializing',
  'running',
  'checkpointing',
])

export const METHOD_TITLES: Record<string, string> = {
  sft: 'Supervised fine-tune',
  dpo: 'Direct preference optimization',
  lora: 'LoRA adapter',
  qlora: 'Quantized LoRA',
  full_ft: 'Full fine-tune',
  ppo: 'PPO RLHF',
}

export const FALLBACK_GPU_TYPES = ['A100-80G', 'A100-40G', 'V100-32G', 'T4-16G'] as const

export const RECOMMENDED_GPUS: Record<string, string[]> = {
  sft: ['A100-80G', 'A100-40G'],
  dpo: ['A100-80G'],
  lora: ['A100-40G', 'V100-32G'],
  qlora: ['T4-16G', 'V100-32G'],
  full_ft: ['A100-80G'],
  ppo: ['A100-80G'],
}

export const METHOD_ORDER: Array<TrainingJob['method']> = ['sft', 'dpo', 'lora', 'qlora', 'full_ft', 'ppo']

export function clampGpuCount(v: unknown): number {
  const n = Math.floor(Number(v) || 1)
  return Math.max(1, Math.min(32, n))
}
