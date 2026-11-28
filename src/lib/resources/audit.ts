import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type AuditEntry = components['schemas']['AuditEntry']

export interface AuditPage {
  entries: AuditEntry[]
  total?: number
  nextCursor: string | null
}

export interface AuditFilters {
  action?: string
  resourceType?: string
  actorId?: string
  after?: string
  before?: string
}

export const auditKeys = {
  all: (orgId: string | null) => ['audit', orgId] as const,
  entries: (filters: AuditFilters) => (orgId: string | null) =>
    [
      'audit',
      orgId,
      'entries',
      filters.action ?? '',
      filters.resourceType ?? '',
      filters.actorId ?? '',
      filters.after ?? '',
      filters.before ?? '',
    ] as const,
}

export function fetchAuditEntries(
  orgId: string,
  filters?: AuditFilters,
  opts?: { limit?: number; cursor?: string },
): Promise<AuditPage> {
  return apiFetch<AuditPage>('/audit/entries', {
    orgId,
    params: {
      action: filters?.action,
      resourceType: filters?.resourceType,
      actorId: filters?.actorId,
      after: filters?.after,
      before: filters?.before,
      limit: opts?.limit,
      cursor: opts?.cursor,
    },
  })
}
