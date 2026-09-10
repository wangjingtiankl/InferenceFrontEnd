// Resource module — org members (framework @saaskit/module-org routes). React-free.
// Unlike every product module, these routes carry orgId in the PATH (/orgs/:orgId/…)
// — resolveOrg is mounted as a path-pattern middleware on /orgs/* and steals :id/:orgId
// params, so apiFetch's `orgId` query option is NOT used here; fetchers interpolate.
// Shapes (ok() envelope = {success, data, meta?}):
//   GET /orgs/:orgId → { org, memberCount, myRole } — multi-part payload the canonical
//     peeler would collapse to its 'org' singleton (memberCount/myRole dropped), so the
//     fetcher opts out (peel:false) and peels the generic {data} envelope itself.
//   GET /orgs/:orgId/members?page&pageSize → { members } + meta pagination — the
//     peeler's lone-array rule returns the array and drops meta; apiFetch exposes no
//     meta, so the console asks for pageSize=100 and reads the members array only.
//   POST/PATCH → { member } ('member' is not a peeler singleton key and the member
//     record has no id field, so the wrapper survives peeling) / DELETE → { removed: true }.
import { apiFetch } from '@/lib/api'
import { peelEnvelope } from '@/lib/transport'
import type { OrgMember, OrgMemberRole, OrgSummary } from '@/types/api'

export const membersKeys = {
  summary: ['org-summary'] as unknown[],
  list: ['org-members'] as unknown[],
}

export async function fetchOrgSummary(orgId: string): Promise<OrgSummary> {
  const raw = await apiFetch<unknown>(`/orgs/${orgId}`, { peel: false })
  return peelEnvelope<OrgSummary>(raw)
}

export async function fetchOrgMembers(orgId: string): Promise<OrgMember[]> {
  return apiFetch<OrgMember[]>(`/orgs/${orgId}/members?page=1&pageSize=100`)
}

export async function addMember(orgId: string, userId: string, role: OrgMemberRole): Promise<OrgMember> {
  const raw = await apiFetch<unknown>(`/orgs/${orgId}/members`, {
    method: 'POST',
    body: JSON.stringify({ userId, role }),
    peel: false,
  })
  const data = peelEnvelope<{ member?: OrgMember }>(raw)
  if (!data?.member) throw new Error('Add member: unexpected response')
  return data.member
}

export async function updateMemberRole(orgId: string, userId: string, role: OrgMemberRole): Promise<OrgMember> {
  const raw = await apiFetch<unknown>(`/orgs/${orgId}/members/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
    peel: false,
  })
  const data = peelEnvelope<{ member?: OrgMember }>(raw)
  if (!data?.member) throw new Error('Update member role: unexpected response')
  return data.member
}

export async function removeMember(orgId: string, userId: string): Promise<void> {
  await apiFetch<unknown>(`/orgs/${orgId}/members/${userId}`, { method: 'DELETE', peel: false })
}
