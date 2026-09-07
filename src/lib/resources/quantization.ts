// Resource module — quantization (/quantization). React-free.
// Shapes: options → { options: [...] } — the peeler's lone-array rule strips the wrapper
// to the bare QuantizationOption[] (the mock's peeler-era extra `versionId` key was
// removed in C3). pre-quantize → { version, manifest, jobId, costCny } where the peeler
// returns the version row (call site keeps its id-dig fallback); select → { selection,
// fallbackChain } passes through unpeeled.
import { apiFetch } from '@/lib/api'
import type { QuantizationOption } from '@/types/api'

export const quantizationKeys = {
  options: (versionId: string) => ['quant-options', versionId] as unknown[],
}

export function fetchQuantizationOptions(orgId: string, versionId: string): Promise<QuantizationOption[]> {
  return apiFetch<QuantizationOption[]>(`/quantization/options/${versionId}`, { orgId })
}

export function preQuantize(
  orgId: string,
  payload: { versionId: string; method: string; bits: number },
): Promise<unknown> {
  return apiFetch('/quantization/pre-quantize', {
    method: 'POST',
    orgId,
    body: JSON.stringify({ orgId, ...payload }),
  })
}

export function selectQuantization(
  orgId: string,
  payload: { versionId: string; method: string },
): Promise<unknown> {
  return apiFetch('/quantization/select', {
    method: 'POST',
    orgId,
    body: JSON.stringify({ orgId, ...payload }),
  })
}
