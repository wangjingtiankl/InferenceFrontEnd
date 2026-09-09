// Resource module — hub import (/hub-import, ADR-0026 paste-a-ModelScope-URL import
// + pin-to-storage). React-free.
// Shapes: POST /hub-import/models → {success, data:{model, version, detection, hubRef,
// stagedFiles, hubFiles, stagedBytes, hubBytes, durationMs}} and POST
// /hub-import/versions/:versionId/pin → {success, data:{alreadyPinned, newlyStaged:
// {files, bytes}, version, durationMs}}. Both are multi-part payloads the generic
// peeler would collapse to their lone 'model'/'version' singleton (siblings dropped,
// like {job, progress} → job), so the fetchers opt out (apiFetch peel:false) and peel
// the generic {data} envelope themselves via transport's peelEnvelope — the exact
// function apiFetch runs for every other endpoint.
import { apiFetch } from '@/lib/api'
import { peelEnvelope } from '@/lib/transport'
import type { HubImportResult, HubPinResult } from '@/types/api'

export const hubImportKeys = {
  all: ['hub-import'] as unknown[],
}

export type HubImportInput = {
  /** ModelScope URL or `{ns}/{name}` repo id. */
  source: string
  name?: string
  tag?: string
}

export async function importFromHub(orgId: string, input: HubImportInput): Promise<HubImportResult> {
  const body: Record<string, unknown> = { source: input.source }
  if (input.name) body.name = input.name
  if (input.tag) body.tag = input.tag
  const raw = await apiFetch<unknown>('/hub-import/models', {
    method: 'POST',
    orgId,
    body: JSON.stringify(body),
    peel: false,
  })
  return peelEnvelope<HubImportResult>(raw)
}

export async function pinVersion(orgId: string, versionId: string): Promise<HubPinResult> {
  const raw = await apiFetch<unknown>(`/hub-import/versions/${versionId}/pin`, {
    method: 'POST',
    orgId,
    peel: false,
  })
  return peelEnvelope<HubPinResult>(raw)
}
