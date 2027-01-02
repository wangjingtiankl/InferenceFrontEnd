import type { TrainingJob } from '@/types/api'

export const METHOD_ORDER: Array<TrainingJob['method']> = ['lora', 'qlora']

const MAX_TRAINABLE_BASE_PARAM_B = 40

export function isTrainableBase(detectionResult: unknown): boolean {
  const dr = detectionResult as { parameterCount?: unknown } | null | undefined
  return typeof dr?.parameterCount === 'number' && Number.isFinite(dr.parameterCount) && dr.parameterCount > 0 && dr.parameterCount <= MAX_TRAINABLE_BASE_PARAM_B
}

export type QuantizationConflict = 'fp8-qlora' | 'prequantized' | 'large-16bit'

const PREQUANTIZED_FORMATS = ['gguf', 'gptq', 'awq', 'int4', 'int8']

const LARGE_BASE_MIN_PARAM_B = 16

const UNKNOWN_QUANTIZATION = new Set(['unknown', 'none', 'null', 'n/a', 'na', '-', 'unquantized'])

const FP8_EXCLUDED_FORMATS = ['gguf', 'gptq', 'awq', 'int4', 'int8', 'bitsandbytes', 'compressed-tensors', 'aqlm', 'hqq', 'eetq', 'mxfp4']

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
  for (const candidate of [v?.quantization, v?.detectionResult?.quantization]) {
    const raw = trimmedString(candidate)
    if (!raw) continue
    const quantization = raw.toLowerCase()
    if (!UNKNOWN_QUANTIZATION.has(quantization)) return quantization
  }
  return null
}

function isStrictFp8Quantization(quantization: string): boolean {
  if (FP8_EXCLUDED_FORMATS.some((fmt) => quantization.includes(fmt))) return false
  return (
    quantization === 'fp8' ||
    quantization.startsWith('fp8_') ||
    quantization.startsWith('fp8-') ||
    quantization === 'modelopt_fp8' ||
    quantization.startsWith('modelopt_fp8_') ||
    quantization.startsWith('finegrained_fp8') ||
    quantization.startsWith('fbgemm_fp8')
  )
}

export function isLargeTrainableBase(version: unknown): boolean {
  const v = version as VersionQuantizationShape
  const pc = v?.detectionResult?.parameterCount
  return typeof pc === 'number' && Number.isFinite(pc) && pc > LARGE_BASE_MIN_PARAM_B && pc <= MAX_TRAINABLE_BASE_PARAM_B
}

export function quantizationConflict(version: unknown, method: string): QuantizationConflict | null {
  const v = version as VersionQuantizationShape
  const formats = [v?.modelFormat, v?.detectionResult?.modelFormat, v?.kind]
  if (formats.some((fmt) => trimmedString(fmt)?.toLowerCase().includes('gguf'))) return 'prequantized'
  const quantization = normalizedQuantization(v)
  if (quantization && (PREQUANTIZED_FORMATS.some((fmt) => quantization.includes(fmt)) || GGUF_QUANTIZATION_LEVEL.test(quantization))) {
    return 'prequantized'
  }
  if (quantization && isStrictFp8Quantization(quantization)) {
    return method === 'qlora' ? 'fp8-qlora' : null
  }
  if (isLargeTrainableBase(v)) return 'large-16bit'
  return null
}
