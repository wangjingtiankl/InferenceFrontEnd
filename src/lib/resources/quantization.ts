// Resource module — quantization (/quantization). React-free.
// Post-envelope wire shapes: options → { options: QuantizationOption[] };
// pre-quantize → { version, manifest?, jobId?, costCny? } — returned whole so
// the manifest/jobId/costCny context reaches the call site; select →
// { selection, fallbackChain } (no derived version — realtime methods only).
import { apiFetch } from '@/lib/api'
import type { ModelVersion, QuantizationOption } from '@/types/api'

export const quantizationKeys = {
  options: (versionId: string) => ['quant-options', versionId] as unknown[],
}

/** POST /quantization/pre-quantize data payload — the derived version plus
 *  its build context (manifest key, async job id, estimated cost). */
export type PreQuantizeResult = {
  version: ModelVersion
  manifest?: unknown
  jobId?: string | null
  costCny?: number
}

/** POST /quantization/select data payload — chosen method + ordered fallbacks. */
export type QuantizationSelection = {
  selection: QuantizationOption & { quantized?: boolean; source?: string }
  fallbackChain: Array<{ method: string; bits: number; reason?: string; estimatedVramMb?: number }>
}

export async function fetchQuantizationOptions(orgId: string, versionId: string): Promise<QuantizationOption[]> {
  return (await apiFetch<{ options: QuantizationOption[] }>(`/quantization/options/${versionId}`, { orgId })).options
}

export function preQuantize(
  orgId: string,
  payload: { versionId: string; method: string; bits: number },
): Promise<PreQuantizeResult> {
  return apiFetch<PreQuantizeResult>('/quantization/pre-quantize', {
    method: 'POST',
    orgId,
    body: JSON.stringify({ orgId, ...payload }),
  })
}

export function selectQuantization(
  orgId: string,
  payload: { versionId: string; method: string },
): Promise<QuantizationSelection> {
  return apiFetch<QuantizationSelection>('/quantization/select', {
    method: 'POST',
    orgId,
    body: JSON.stringify({ orgId, ...payload }),
  })
}
