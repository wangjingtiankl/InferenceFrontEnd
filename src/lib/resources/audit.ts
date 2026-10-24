// Resource module — the org's audit trail (GET /audit/entries). React-free.
//
// The wire shape comes from the generated OpenAPI contract
// (components['schemas']['AuditEntry']): one row per mutating request plus the
// framework's own org/member/subscription events. The route is org-scoped
// (?orgId=) and member-visible; `?action=` takes an exact action
// ('POST /deployments') or the 'family.*' prefix form ('member.*' covers every
// member event). `?actorId=` also matches the literal 'anonymous' the backend
// writes for pre-session rows.
//
// ENVELOPE: the OpenAPI 200 body is the bare {entries,total,nextCursor}
// object, while the mounted SaasKit module answers `c.json(ok(result))` — i.e.
// {success:true,data:{…}}. peelEnvelope yields the SAME object from both (a
// {success,data} layer is consumed and the walk stops there; a bare object
// has no `data` key and is left alone), so the console declares the peeled
// shape once and never branches on the dialect.
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

/** One audit row, exactly as GET /audit/entries serves it. */
export type AuditEntry = components['schemas']['AuditEntry']

/** Peeled shape of GET /audit/entries — the page object as-is. */
export interface AuditPage {
  entries: AuditEntry[]
  /**
   * Matching rows under the current filters. The backend counts WITH the
   * cursor condition applied, so the number shrinks page by page — show it for
   * the FIRST page only (a walk's later pages are strictly smaller).
   */
  total?: number
  /** Last entry id of the page — pass back as `cursor` for the next one; null on the last page. */
  nextCursor: string | null
}

/** The filter set the console exposes — a subset of the wire's query params. */
export interface AuditFilters {
  /** Exact action ('POST /deployments') or the 'family.*' prefix form. */
  action?: string
  /** Exact resource family ('deployments', 'member', 'org', …). */
  resourceType?: string
  /** Exact actor — a user id, or 'anonymous' for pre-session rows. */
  actorId?: string
  /** Entries recorded at/after this instant (ISO 8601). */
  after?: string
  /** Entries recorded at/before this instant (ISO 8601). */
  before?: string
}

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
// The filter values ride the key as plain strings so two filter sets never
// share a cache entry.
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

/**
 * One page of the org's audit trail. `cursor` walks the keyset forward — the
 * backend's cursor is the last entry id of the previous page (stable, unlike
 * an offset).
 */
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
