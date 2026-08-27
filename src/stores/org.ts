import { create } from 'zustand'
import { apiFetch, ApiError } from '@/lib/api'
import { ACTIVE_ORG_KEY } from '@/lib/constants'
import { slugify } from '@/lib/utils'
import type { Org } from '@/types/api'

type OrgState = {
  orgs: Org[]
  activeOrgId: string | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  switchOrg: (id: string) => void
  createOrg: (name: string) => Promise<Org>
}

function readStored(): string | null {
  try {
    return localStorage.getItem(ACTIVE_ORG_KEY)
  } catch {
    return null
  }
}

export const useOrg = create<OrgState>((set, get) => ({
  orgs: [],
  activeOrgId: readStored(),
  loading: true,
  error: null,

  refresh: async () => {
    set({ loading: true, error: null })
    try {
      const data = await apiFetch<{ orgs: Org[] } | { data: { orgs: Org[] } } | Org[]>('/orgs')
      let orgs: Org[] = []
      if (Array.isArray(data)) orgs = data
      else if (data && typeof data === 'object' && 'orgs' in data) orgs = (data as { orgs: Org[] }).orgs
      else if (data && typeof data === 'object' && 'data' in data) {
        const inner = (data as { data: { orgs: Org[] } }).data
        orgs = inner?.orgs ?? []
      }
      // normalize role field if backend uses membership join
      const stored = get().activeOrgId
      const valid = stored && orgs.some((o) => o.id === stored) ? stored : (orgs[0]?.id ?? null)
      if (valid !== stored) {
        try {
          if (valid) localStorage.setItem(ACTIVE_ORG_KEY, valid)
          else localStorage.removeItem(ACTIVE_ORG_KEY)
        } catch {}
      }
      set({ orgs, activeOrgId: valid, loading: false })
    } catch (e) {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed to load orgs'
      set({ error: msg, loading: false })
    }
  },

  switchOrg: (id) => {
    try {
      localStorage.setItem(ACTIVE_ORG_KEY, id)
    } catch {}
    set({ activeOrgId: id })
  },

  createOrg: async (name) => {
    const body = { name, slug: slugify(name) }
    const data = await apiFetch<{ org: Org } | { data: { org: Org } }>('/orgs', { method: 'POST', body: JSON.stringify(body) })
    let org: Org | null = null
    if (data && typeof data === 'object' && 'org' in data) org = (data as { org: Org }).org
    else if (data && typeof data === 'object' && 'data' in data) org = (data as { data: { org: Org } }).data.org
    if (!org) throw new Error('Create org: unexpected response')
    const { orgs } = get()
    const next = [...orgs, org]
    try {
      localStorage.setItem(ACTIVE_ORG_KEY, org.id)
    } catch {}
    set({ orgs: next, activeOrgId: org.id })
    return org
  },
}))
