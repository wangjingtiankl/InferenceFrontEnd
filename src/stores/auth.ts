import { create } from 'zustand'
import { apiFetch } from '@/lib/api'
import type { User } from '@/types/api'

type AuthState = {
  user: User | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, name?: string) => Promise<void>
  logout: () => Promise<void>
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: true,
  error: null,

  refresh: async () => {
    set({ loading: true, error: null })
    try {
      const data = (await apiFetch<{ user: User | null }>('/auth/session')) as { user: User | null }
      // Some deployments wrap in {success,data}, handle both
      const user = (data as unknown as { user?: User | null })?.user ?? (data as unknown as { data?: { user: User | null } })?.data?.user ?? (data.user as User | null)
      // fallback: if shape is {user}
      set({ user: user ?? null, loading: false })
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load session'
      set({ error: msg, loading: false })
    }
  },

  login: async (email, password) => {
    set({ error: null })
    await apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
    const data = (await apiFetch<{ user: User | null }>('/auth/session')) as { user: User | null }
    const user = (data as unknown as { user: User | null })?.user ?? data.user ?? null
    set({ user })
  },

  register: async (email, password, name) => {
    set({ error: null })
    await apiFetch('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, name }) })
    // auto-login after register — backend sets cookie on register? Some stacks do, but we login explicitly
    try {
      await apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
    } catch {
      // register may already have logged in; ignore
    }
    const data = (await apiFetch<{ user: User | null }>('/auth/session')) as { user: User | null }
    const user = (data as unknown as { user: User | null })?.user ?? data.user ?? null
    set({ user })
  },

  logout: async () => {
    await apiFetch('/auth/logout', { method: 'POST' })
    set({ user: null })
  },
}))
