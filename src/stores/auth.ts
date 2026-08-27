import { create } from 'zustand'
import { apiFetch } from '@/lib/api'
import type { User } from '@/types/api'

function extractUser(data: unknown): User | null {
  if (!data || typeof data !== 'object') return null
  // {success,data:{user}} or {data:{user}} or {user}
  if ('user' in data) {
    const u = (data as { user: unknown }).user
    if (u && typeof u === 'object' && 'email' in u) return u as User
  }
  if ('data' in data) {
    const inner = (data as { data: unknown }).data
    if (inner && typeof inner === 'object' && 'user' in inner) {
      const u = (inner as { user: unknown }).user
      if (u && typeof u === 'object' && 'email' in u) return u as User
    }
    // some wrappers return data itself as user
    if (inner && typeof inner === 'object' && 'email' in inner) return inner as User
  }
  return null
}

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
      const user = extractUser(data)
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
    const loginUser = extractUser(loginData)
    if (loginUser) { set({ user: loginUser }); return }
    // Fallback: hydrate via /auth/me
    let data: unknown
    try { data = await apiFetch<unknown>('/auth/me') } catch { data = await apiFetch<unknown>('/auth/session') }
    const user = extractUser(data)
    set({ user: user ?? null })
  },

  register: async (email, password, name) => {
    set({ error: null })
    const regData = await apiFetch<unknown>('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, name }) })
    const regUser = extractUser(regData)
    if (regUser) { set({ user: regUser }); return }
    // Fallback: try login then me
    try {
      const loginData = await apiFetch<unknown>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
      const u = extractUser(loginData)
      if (u) { set({ user: u }); return }
    } catch {}
    let data: unknown
    try { data = await apiFetch<unknown>('/auth/me') } catch { data = await apiFetch<unknown>('/auth/session') }
    const user = extractUser(data)
    set({ user: user ?? null })
  },

  logout: async () => {
    await apiFetch('/auth/logout', { method: 'POST' })
    set({ user: null })
  },
}))
