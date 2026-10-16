// Resource module — hub import (/hub-import, ADR-0026 paste-a-ModelScope-URL import).
// React-free.
// Post-envelope shape: POST /hub-import/models → {model, version, detection, hubRef,
// stagedFiles, hubFiles, stagedBytes, hubBytes, durationMs} = HubImportResult. The
// multi-part payload IS the result type — apiFetch's envelope-only peel keeps every sibling.
import { apiFetch } from '@/lib/api'
import type { HubImportResult } from '@/types/api'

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
