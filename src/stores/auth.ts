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
      let user: User | null = null
      try {
        const data = await apiFetch<{ user: User | null }>('/auth/me')
        user = data?.user ?? null
      } catch {
        const data = await apiFetch<{ user: User | null }>('/auth/session')
        user = data?.user ?? null
      }
      set({ user: user ?? null, loading: false })
    } catch (e) {
      // No session = unauthenticated, not error
      const msg =
        e instanceof Error && e.message.includes('401')
          ? null
          : e instanceof Error
            ? e.message
            : 'Failed to load session'
      if (msg) set({ error: msg, loading: false, user: null })
      else set({ user: null, loading: false, error: null })
    }
  },

  login: async (email, password) => {
    set({ error: null })
    // /auth/login returns { user } inside peeled envelope and sets HttpOnly cookie
    const { user } = await apiFetch<{ user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    if (user) {
      set({ user })
      return
    }
    // Fallback: hydrate via /auth/me
    let fallback: User | null = null
    try {
      const data = await apiFetch<{ user: User | null }>('/auth/me')
      fallback = data?.user ?? null
    } catch {
      const data = await apiFetch<{ user: User | null }>('/auth/session')
      fallback = data?.user ?? null
    }
    set({ user: fallback ?? null })
  },

  register: async (email, password, name) => {
    set({ error: null })
    const { user: regUser } = await apiFetch<{ user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    })
    if (regUser) {
      set({ user: regUser })
      return
    }
    // Fallback: try login then me
    try {
      const { user } = await apiFetch<{ user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      if (user) {
        set({ user })
        return
      }
    } catch {}
    let fallback: User | null = null
    try {
      const data = await apiFetch<{ user: User | null }>('/auth/me')
      fallback = data?.user ?? null
    } catch {
      const data = await apiFetch<{ user: User | null }>('/auth/session')
      fallback = data?.user ?? null
    }
    set({ user: fallback ?? null })
  },

  logout: async () => {
    await apiFetch('/auth/logout', { method: 'POST' })
    set({ user: null })
  },
}))
