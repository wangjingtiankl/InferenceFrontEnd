import type { TrainingJob } from '@/types/api'

export const METHOD_ORDER: Array<TrainingJob['method']> = ['lora', 'qlora']

const MAX_TRAINABLE_BASE_PARAM_B = 40

export function isTrainableBase(detectionResult: unknown): boolean {
  const dr = detectionResult as { parameterCount?: unknown } | null | undefined
  return typeof dr?.parameterCount === 'number' && dr.parameterCount > 0 && dr.parameterCount <= MAX_TRAINABLE_BASE_PARAM_B
}

export type QuantizationConflict = 'fp8-qlora' | 'prequantized'

const PREQUANTIZED_FORMATS = ['gguf', 'gptq', 'awq', 'int4', 'int8']

const GGUF_QUANTIZATION_LEVEL = /^(?:i?q[2-8]_[0-9a-z_]+|tq[12]_[0-9a-z_]+|mxfp4)$/i

function trimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

export function quantizationConflict(version: unknown, method: string): QuantizationConflict | null {
  const v = version as {
    quantization?: unknown
    modelFormat?: unknown
    kind?: unknown
    detectionResult?: { quantization?: unknown; modelFormat?: unknown } | null
  } | null | undefined
  const formats = [v?.modelFormat, v?.detectionResult?.modelFormat, v?.kind]
  if (formats.some((fmt) => trimmedString(fmt)?.toLowerCase().includes('gguf'))) return 'prequantized'
  const raw = trimmedString(v?.quantization) ?? trimmedString(v?.detectionResult?.quantization)
  if (!raw) return null
  const quantization = raw.toLowerCase()
  if (PREQUANTIZED_FORMATS.some((fmt) => quantization.includes(fmt)) || GGUF_QUANTIZATION_LEVEL.test(raw)) return 'prequantized'
  if (quantization.includes('fp8') && method === 'qlora') return 'fp8-qlora'
  return null
}
