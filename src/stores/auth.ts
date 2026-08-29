import { create } from 'zustand'
import { unwrapSingleton } from '@/lib/unwrap'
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
      // SaasKit v2 exposes GET /auth/me (wrapped {success,data:{user}}); older docs use /auth/session
      let data: unknown
      try {
        data = await apiFetch<unknown>('/auth/me')
      } catch {
        data = await apiFetch<unknown>('/auth/session')
      }
      const user = (unwrapSingleton<User>(data, 'user') ?? null)
      set({ user: user ?? null, loading: false })
    } catch (e) {
      // No session = unauthenticated, not error
      const msg = e instanceof Error && e.message.includes('401') ? null : e instanceof Error ? e.message : 'Failed to load session'
      if (msg) set({ error: msg, loading: false, user: null })
      else set({ user: null, loading: false, error: null })
    }
  },

  login: async (email, password) => {
    set({ error: null })
    // /auth/login returns {success,data:{user}} and sets HttpOnly cookie
    const loginData = await apiFetch<unknown>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
    const loginUser = (unwrapSingleton<User>(loginData, 'user') ?? null)
    if (loginUser) { set({ user: loginUser }); return }
    // Fallback: hydrate via /auth/me
    let data: unknown
    try { data = await apiFetch<unknown>('/auth/me') } catch { data = await apiFetch<unknown>('/auth/session') }
    const user = (unwrapSingleton<User>(data, 'user') ?? null)
    set({ user: user ?? null })
  },

  register: async (email, password, name) => {
    set({ error: null })
    const regData = await apiFetch<unknown>('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, name }) })
    const regUser = (unwrapSingleton<User>(regData, 'user') ?? null)
    if (regUser) { set({ user: regUser }); return }
    // Fallback: try login then me
    try {
      const loginData = await apiFetch<unknown>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
      const u = (unwrapSingleton<User>(loginData, 'user') ?? null)
      if (u) { set({ user: u }); return }
    } catch {}
    let data: unknown
    try { data = await apiFetch<unknown>('/auth/me') } catch { data = await apiFetch<unknown>('/auth/session') }
    const user = (unwrapSingleton<User>(data, 'user') ?? null)
    set({ user: user ?? null })
  },

  logout: async () => {
    await apiFetch('/auth/logout', { method: 'POST' })
    set({ user: null })
  },
}))
