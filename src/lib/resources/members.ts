// Resource module — org members (framework @saaskit/module-org routes). React-free.
// Unlike every product module, these routes carry orgId in the PATH (/orgs/:orgId/…)
// — resolveOrg is mounted as a path-pattern middleware on /orgs/* and steals :id/:orgId
// params, so apiFetch's `orgId` query option is NOT used here; fetchers interpolate.
// Post-envelope shapes (ok() envelope = {success, data, meta?}):
//   GET /orgs/:orgId → { org, memberCount, myRole } = OrgSummary — the data
//     payload IS the summary type, returned whole.
//   GET /orgs/:orgId/members?page&pageSize → { members } + envelope-level meta —
//     apiFetch exposes no meta, so the console asks for pageSize=100 and digs
//     the members array only.
//   POST/PATCH → { member } / DELETE → { removed: true }.
import { apiFetch } from '@/lib/api'
import type { OrgMember, OrgMemberRole, OrgSummary } from '@/types/api'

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
  return (await apiFetch<{ members: OrgMember[] }>(`/orgs/${orgId}/members?page=1&pageSize=100`)).members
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
