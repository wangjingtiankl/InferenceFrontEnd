// Resource module — org members (framework @saaskit/module-org routes). React-free.
// Unlike every product module, these routes carry orgId in the PATH (/orgs/:orgId/…)
// — resolveOrg is mounted as a path-pattern middleware on /orgs/* and steals :id/:orgId
// params, so apiFetch's `orgId` query option is NOT used here; fetchers interpolate.
// Post-envelope shapes (ok() envelope = {success, data, meta?}):
//   GET /orgs/:orgId → { org, memberCount, myRole } = OrgSummary — the data
//     payload IS the summary type, returned whole.
//   GET /orgs/:orgId/members?page&pageSize → { members } + envelope-level
//     meta { page, pageSize, total } — fetchOrgMembers walks every page via
//     apiFetchWithMeta so organizations with >100 members are never truncated.
//   POST/PATCH → { member } / DELETE → { removed: true }.
import { apiFetch, apiFetchWithMeta } from '@/lib/api'
import type { OrgMember, OrgMemberRole, OrgSummary } from '@/types/api'

const MEMBERS_PAGE_SIZE = 100
const MAX_MEMBER_PAGES = 1000

export type OrgMembersPageMeta = {
  page?: number
  pageSize?: number
  total?: number
}

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const membersKeys = {
  all: (orgId: string | null) => ['members', orgId] as const,
  summary: (orgId: string | null) => ['members', orgId, 'summary'] as const,
  list: (orgId: string | null) => ['members', orgId, 'list'] as const,
}

export function fetchOrgSummary(orgId: string): Promise<OrgSummary> {
  return apiFetch<OrgSummary>(`/orgs/${orgId}`)
}

export async function fetchOrgMembers(orgId: string): Promise<OrgMember[]> {
  const all: OrgMember[] = []
  const seen = new Set<string>()

  for (let page = 1; page <= MAX_MEMBER_PAGES; page++) {
    const { data, meta } = await apiFetchWithMeta<{ members?: OrgMember[] }, OrgMembersPageMeta>(
      `/orgs/${orgId}/members`,
      { params: { page, pageSize: MEMBERS_PAGE_SIZE } },
    )
    const batch = data?.members ?? []
    for (const member of batch) {
      if (!seen.has(member.userId)) {
        seen.add(member.userId)
        all.push(member)
      }
    }
    if (batch.length === 0) break

    const effectivePageSize =
      typeof meta?.pageSize === 'number' && meta.pageSize > 0 ? meta.pageSize : MEMBERS_PAGE_SIZE
    if (typeof meta?.total === 'number' && Number.isFinite(meta.total)) {
      if (page * effectivePageSize >= meta.total || all.length >= meta.total) break
    } else if (batch.length < effectivePageSize) {
      break
    }
  }

  return all
}

export async function addMember(orgId: string, userId: string, role: OrgMemberRole): Promise<OrgMember> {
  const data = await apiFetch<{ member?: OrgMember }>(`/orgs/${orgId}/members`, {
    method: 'POST',
    body: JSON.stringify({ userId, role }),
  })
  if (!data?.member) throw new Error('Add member: unexpected response')
  return data.member
}

export async function updateMemberRole(orgId: string, userId: string, role: OrgMemberRole): Promise<OrgMember> {
  const data = await apiFetch<{ member?: OrgMember }>(`/orgs/${orgId}/members/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  })
  if (!data?.member) throw new Error('Update member role: unexpected response')
  return data.member
}

export async function removeMember(orgId: string, userId: string): Promise<void> {
  await apiFetch(`/orgs/${orgId}/members/${userId}`, { method: 'DELETE' })
}
