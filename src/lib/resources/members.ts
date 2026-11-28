import { apiFetch } from '@/lib/api'
import type { OrgMember, OrgMemberRole, OrgSummary } from '@/types/api'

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
