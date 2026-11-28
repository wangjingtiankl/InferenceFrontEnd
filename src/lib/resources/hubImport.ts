import { apiFetch } from '@/lib/api'
import type { HubImportResult } from '@/types/api'

export type HubImportInput = {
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
