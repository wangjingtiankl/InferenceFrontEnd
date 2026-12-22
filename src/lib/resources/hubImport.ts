import { apiFetch } from '@/lib/api'
import type { HubImportResult, HubVariantSummary } from '@/types/api'

export type HubImportInput = {
  source: string
  name?: string
  tag?: string
  includePaths?: string[]
}

function asVariantSummary(value: unknown): HubVariantSummary | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (typeof v.id !== 'string' || typeof v.kind !== 'string' || typeof v.label !== 'string') return null
  if (!Array.isArray(v.includePaths) || v.includePaths.length === 0 || v.includePaths.some((p) => typeof p !== 'string' || !p)) return null
  return {
    id: v.id,
    kind: v.kind as HubVariantSummary['kind'],
    label: v.label,
    quantization: typeof v.quantization === 'string' ? v.quantization : undefined,
    mmprojPath: typeof v.mmprojPath === 'string' ? v.mmprojPath : undefined,
    fileCount: typeof v.fileCount === 'number' ? v.fileCount : v.includePaths.length,
    totalBytes: typeof v.totalBytes === 'number' ? v.totalBytes : 0,
    includePaths: v.includePaths,
  }
}

export function hubVariantChoices(error: unknown): HubVariantSummary[] | null {
  if (!error || typeof error !== 'object') return null
  const details = (error as { details?: unknown }).details
  if (!details || typeof details !== 'object') return null
  const choices = (details as { choices?: unknown }).choices
  if (!Array.isArray(choices)) return null
  const picked = choices.map(asVariantSummary).filter((c): c is HubVariantSummary => c !== null)
  return picked.length ? picked : null
}

export function importFromHub(orgId: string, input: HubImportInput): Promise<HubImportResult> {
  const body: Record<string, unknown> = { source: input.source }
  if (input.name) body.name = input.name
  if (input.tag) body.tag = input.tag
  if (input.includePaths?.length) body.includePaths = input.includePaths
  return apiFetch<HubImportResult>('/hub-import/models', {
    method: 'POST',
    orgId,
    body: JSON.stringify(body),
  })
}
