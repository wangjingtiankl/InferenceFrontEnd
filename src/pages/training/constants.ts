import type { TrainingJob } from '@/types/api'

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
