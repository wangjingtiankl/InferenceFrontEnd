import { apiFetch, apiFetchWithMeta } from '@/lib/api'
import type { OrgMember, OrgMemberRole, OrgSummary } from '@/types/api'

const MEMBERS_PAGE_SIZE = 100
const MAX_MEMBER_PAGES = 1000
const MAX_MEMBER_WALKS = 3

class OrgMembersChangedError extends Error {
  constructor() {
    super('Organization members changed while loading; please retry.')
    this.name = 'OrgMembersChangedError'
  }
}

export type OrgMembersPageMeta = {
  page?: number
  pageSize?: number
  total?: number
}

export type OrgMemberWire = {
  member?: OrgMember
}

export const membersKeys = {
  all: (orgId: string | null) => ['members', orgId] as const,
  summary: (orgId: string | null) => ['members', orgId, 'summary'] as const,
  list: (orgId: string | null) => ['members', orgId, 'list'] as const,
}

export function fetchOrgSummary(orgId: string): Promise<OrgSummary> {
  return apiFetch<OrgSummary>(`/orgs/${orgId}`)
}

function normalizedTotal(meta: OrgMembersPageMeta | undefined): number | null {
  const total = meta?.total
  return typeof total === 'number' && Number.isSafeInteger(total) && total >= 0 ? total : null
}

async function walkOrgMembers(orgId: string): Promise<OrgMember[]> {
  const all: OrgMember[] = []
  const seen = new Set<string>()
  let expectedTotal: number | null = null

  for (let page = 1; page <= MAX_MEMBER_PAGES; page++) {
    const { data, meta } = await apiFetchWithMeta<{ members?: OrgMember[] }, OrgMembersPageMeta>(
      `/orgs/${orgId}/members`,
      { params: { page, pageSize: MEMBERS_PAGE_SIZE } },
    )
    const batch = data?.members ?? []
    const pageSize =
      typeof meta?.pageSize === 'number' && Number.isSafeInteger(meta.pageSize) && meta.pageSize > 0
        ? meta.pageSize
        : MEMBERS_PAGE_SIZE
    const total = normalizedTotal(meta)

    if (total !== null) {
      if (Math.ceil(total / pageSize) > MAX_MEMBER_PAGES) {
        throw new Error(`Organization member list exceeds the ${MAX_MEMBER_PAGES}-page safety limit`)
      }
      if (expectedTotal !== null && total !== expectedTotal) throw new OrgMembersChangedError()
      expectedTotal = total
    }

    if (batch.length > pageSize) throw new OrgMembersChangedError()
    for (const member of batch) {
      if (seen.has(member.userId)) throw new OrgMembersChangedError()
      seen.add(member.userId)
      all.push(member)
    }

    if (total !== null) {
      if (all.length > total || (batch.length === 0 && all.length < total)) throw new OrgMembersChangedError()
      if (page * pageSize >= total) {
        if (all.length !== total) throw new OrgMembersChangedError()
        return all
      }
    } else if (batch.length < pageSize) {
      return all
    }
  }

  throw new Error(`Organization member list could not be verified within ${MAX_MEMBER_PAGES} pages`)
}

function sameMembers(left: OrgMember[], right: OrgMember[]): boolean {
  if (left.length !== right.length) return false
  const leftIds = new Set(left.map((member) => member.userId))
  return right.every((member) => leftIds.has(member.userId))
}

export async function fetchOrgMembers(orgId: string): Promise<OrgMember[]> {
  for (let attempt = 1; attempt <= MAX_MEMBER_WALKS; attempt++) {
    let members: OrgMember[]
    try {
      members = await walkOrgMembers(orgId)
    } catch (error) {
      if (!(error instanceof OrgMembersChangedError) || attempt === MAX_MEMBER_WALKS) throw error
      continue
    }

    try {
      const verified = await walkOrgMembers(orgId)
      if (!sameMembers(members, verified)) throw new OrgMembersChangedError()
      return verified
    } catch (error) {
      if (!(error instanceof OrgMembersChangedError) || attempt === MAX_MEMBER_WALKS) throw error
    }
  }

  throw new OrgMembersChangedError()
}

export async function addMember(orgId: string, userId: string, role: OrgMemberRole): Promise<OrgMember> {
  const data = await apiFetch<OrgMemberWire>(`/orgs/${orgId}/members`, {
    method: 'POST',
    body: JSON.stringify({ userId, role }),
  })
  if (!data?.member) throw new Error('Add member: unexpected response')
  return data.member
}

export async function updateMemberRole(orgId: string, userId: string, role: OrgMemberRole): Promise<OrgMember> {
  const data = await apiFetch<OrgMemberWire>(`/orgs/${orgId}/members/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  })
  if (!data?.member) throw new Error('Update member role: unexpected response')
  return data.member
}

export async function removeMember(orgId: string, userId: string): Promise<void> {
  await apiFetch(`/orgs/${orgId}/members/${userId}`, { method: 'DELETE' })
}
