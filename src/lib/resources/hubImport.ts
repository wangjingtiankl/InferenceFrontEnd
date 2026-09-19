// Resource module — hub import (/hub-import, ADR-0026 paste-a-ModelScope-URL import
// + pin-to-storage). React-free.
// Post-envelope shapes: POST /hub-import/models → {model, version, detection, hubRef,
// stagedFiles, hubFiles, stagedBytes, hubBytes, durationMs} = HubImportResult, and
// POST /hub-import/versions/:versionId/pin → {alreadyPinned, newlyStaged: {files,
// bytes}, version, durationMs} = HubPinResult. Both multi-part payloads ARE the
// result types — apiFetch's envelope-only peel keeps every sibling.
import { apiFetch } from '@/lib/api'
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

export function importFromHub(orgId: string, input: HubImportInput): Promise<HubImportResult> {
  const body: Record<string, unknown> = { source: input.source }
  if (input.name) body.name = input.name
  if (input.tag) body.tag = input.tag
  return apiFetch<HubImportResult>('/hub-import/models', {
    method: 'POST',
    orgId,
    body: JSON.stringify(body),
  })
}

export function pinVersion(orgId: string, versionId: string): Promise<HubPinResult> {
  return apiFetch<HubPinResult>(`/hub-import/versions/${versionId}/pin`, {
    method: 'POST',
    orgId,
  })
}
