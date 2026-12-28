import type { TrainingJob } from '@/types/api'

export const METHOD_ORDER: Array<TrainingJob['method']> = ['lora', 'qlora']

const MAX_TRAINABLE_BASE_PARAM_B = 40

export function isTrainableBase(detectionResult: unknown): boolean {
  const dr = detectionResult as { parameterCount?: unknown } | null | undefined
  return typeof dr?.parameterCount === 'number' && dr.parameterCount > 0 && dr.parameterCount <= MAX_TRAINABLE_BASE_PARAM_B
}

export type QuantizationConflict = 'fp8-qlora' | 'prequantized' | 'large-16bit' | 'large-qlora'

const PREQUANTIZED_FORMATS = ['gguf', 'gptq', 'awq', 'int4', 'int8']

const LARGE_BASE_MIN_PARAM_B = 16

const SIXTEEN_OR_32_BIT_FORMATS = ['bf16', 'bfloat16', 'fp16', 'float16', 'f16', 'f32', 'float32', 'fp32']

const UNKNOWN_QUANTIZATION = new Set(['unknown', 'none', 'null', 'n/a', 'na', '-'])

const GGUF_QUANTIZATION_LEVEL = /^(?:i?q[2-8]_[0-9a-z_]+|tq[12]_[0-9a-z_]+|mxfp4)$/i

function trimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

type VersionQuantizationShape = {
  quantization?: unknown
  modelFormat?: unknown
  kind?: unknown
  detectionResult?: { quantization?: unknown; modelFormat?: unknown; parameterCount?: unknown } | null
} | null | undefined

function normalizedQuantization(v: VersionQuantizationShape): string | null {
  const raw = trimmedString(v?.quantization) ?? trimmedString(v?.detectionResult?.quantization)
  if (!raw) return null
  const quantization = raw.toLowerCase()
  return UNKNOWN_QUANTIZATION.has(quantization) ? null : quantization
}

export function isLargeTrainableBase(version: unknown): boolean {
  const v = version as VersionQuantizationShape
  const pc = v?.detectionResult?.parameterCount
  return typeof pc === 'number' && Number.isFinite(pc) && pc > LARGE_BASE_MIN_PARAM_B && pc <= MAX_TRAINABLE_BASE_PARAM_B
}

export function largeBaseFp8Hint(version: unknown, method: string): boolean {
  return method === 'lora' && isLargeTrainableBase(version) && normalizedQuantization(version as VersionQuantizationShape) === null
}

export function quantizationConflict(version: unknown, method: string): QuantizationConflict | null {
  const v = version as VersionQuantizationShape
  const formats = [v?.modelFormat, v?.detectionResult?.modelFormat, v?.kind]
  if (formats.some((fmt) => trimmedString(fmt)?.toLowerCase().includes('gguf'))) return 'prequantized'
  const large = isLargeTrainableBase(v)
  const quantization = normalizedQuantization(v)
  if (!quantization) return large && method === 'qlora' ? 'large-qlora' : null
  const raw = trimmedString(v?.quantization) ?? trimmedString(v?.detectionResult?.quantization) ?? ''
  if (PREQUANTIZED_FORMATS.some((fmt) => quantization.includes(fmt)) || GGUF_QUANTIZATION_LEVEL.test(raw)) return 'prequantized'
  if (quantization.includes('fp8') && method === 'qlora') return 'fp8-qlora'
  if (large) {
    if (SIXTEEN_OR_32_BIT_FORMATS.some((fmt) => quantization.includes(fmt))) return 'large-16bit'
    if (method === 'qlora') return 'large-qlora'
  }
  return null
}
