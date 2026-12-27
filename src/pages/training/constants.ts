import type { TrainingJob } from '@/types/api'

export const METHOD_ORDER: Array<TrainingJob['method']> = ['lora', 'qlora']

const MAX_TRAINABLE_BASE_PARAM_B = 40

export function isTrainableBase(detectionResult: unknown): boolean {
  const dr = detectionResult as { parameterCount?: unknown } | null | undefined
  return typeof dr?.parameterCount === 'number' && dr.parameterCount > 0 && dr.parameterCount <= MAX_TRAINABLE_BASE_PARAM_B
}

export type QuantizationConflict = 'fp8-qlora' | 'prequantized'

const PREQUANTIZED_FORMATS = ['gguf', 'gptq', 'awq', 'int4', 'int8']

export function quantizationConflict(version: unknown, method: string): QuantizationConflict | null {
  const v = version as { quantization?: unknown; detectionResult?: { quantization?: unknown } | null } | null | undefined
  const raw = v?.quantization ?? v?.detectionResult?.quantization
  if (typeof raw !== 'string') return null
  const quantization = raw.trim().toLowerCase()
  if (!quantization) return null
  if (PREQUANTIZED_FORMATS.some((fmt) => quantization.includes(fmt))) return 'prequantized'
  if (quantization.includes('fp8') && method === 'qlora') return 'fp8-qlora'
  return null
}
