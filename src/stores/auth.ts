import { create } from 'zustand'
import { apiFetch } from '@/lib/api'
import { teardownSession } from '@/lib/session'
import type { User } from '@/types/api'

type AuthState = {
  user: User | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, name?: string) => Promise<void>
  sendPhoneCode: (phone: string) => Promise<PhoneCodeResult>
  loginWithPhone: (phone: string, code: string) => Promise<void>
  registerWithPhone: (phone: string, code: string, name?: string) => Promise<void>
  logout: () => Promise<void>
}

/** /auth/phone/send-code payload. `devCode` exists only in VITE_MOCK mode
 * (the mock has no real SMS channel; the real backend never returns it). */
type PhoneCodeResult = { phone: string; expiresAt: string; devCode?: string }

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  loading: true,
  error: null,

  refresh: async () => {
    // 已有 user 时静默再验证：AuthGate 每次路由切换都调 refresh，
    // 置 loading 会让 Protected 全屏 spinner 并卸载整棵 Layout 子树。
    set({ loading: get().user == null, error: null })
    try {
      let user: User | null = null
      try {
        user = (await apiFetch<User | null>('/auth/me')) ?? null
      } catch {
        user = (await apiFetch<User | null>('/auth/session')) ?? null
      }
      if (user == null) teardownSession()
      set({ user: user ?? null, loading: false })
    } catch (e) {
      // No session = unauthenticated, not error
      const msg =
        e instanceof Error && e.message.includes('401')
          ? null
          : e instanceof Error
            ? e.message
            : 'Failed to load session'
      // 401 = definitive session loss → wipe tenant state; transient errors
      // (network/5xx) keep stored keys so a hiccup doesn't force re-paste.
      if (msg == null) teardownSession()
      if (msg) set({ error: msg, loading: false, user: null })
      else set({ user: null, loading: false, error: null })
    }
  },

  login: async (email, password) => {
    set({ error: null })
    // /auth/login returns User peeled directly and sets HttpOnly cookie
    const user = await apiFetch<User>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    // New session established — wipe any previous tenant's residue before
    // hydrating (covers account switch without an explicit logout).
    teardownSession()
    if (user) {
      set({ user })
      return
    }
    // Fallback: hydrate via /auth/me
    let fallback: User | null = null
    try {
      fallback = (await apiFetch<User | null>('/auth/me')) ?? null
    } catch {
      fallback = (await apiFetch<User | null>('/auth/session')) ?? null
    }
    set({ user: fallback ?? null })
  },

  register: async (email, password, name) => {
    set({ error: null })
    const regUser = await apiFetch<User>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    })
    teardownSession()
    if (regUser) {
      set({ user: regUser })
      return
    }
    // Fallback: try login then me
    try {
      const user = await apiFetch<User>('/auth/login', {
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
      fallback = (await apiFetch<User | null>('/auth/me')) ?? null
    } catch {
      fallback = (await apiFetch<User | null>('/auth/session')) ?? null
    }
    set({ user: fallback ?? null })
  },

  sendPhoneCode: async (phone) => {
    // /auth/phone/send-code → { phone, expiresAt } (devCode in mock mode)
    return apiFetch<PhoneCodeResult>('/auth/phone/send-code', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    })
  },

  loginWithPhone: async (phone, code) => {
    set({ error: null })
    // /auth/phone/login returns User peeled directly and sets the cookie;
    // unregistered numbers throw ApiError('auth.USER_NOT_FOUND', 404) —
    // the page switches to the register surface.
    const user = await apiFetch<User>('/auth/phone/login', {
      method: 'POST',
      body: JSON.stringify({ phone, code }),
    })
    teardownSession()
    if (user) {
      set({ user })
      return
    }
    // Fallback: hydrate via /auth/me
    let fallback: User | null = null
    try {
      fallback = (await apiFetch<User | null>('/auth/me')) ?? null
    } catch {
      fallback = (await apiFetch<User | null>('/auth/session')) ?? null
    }
    set({ user: fallback ?? null })
  },

  registerWithPhone: async (phone, code, name) => {
    set({ error: null })
    // /auth/phone/register → 201 User + cookie (phoneVerified: true)
    const user = await apiFetch<User>('/auth/phone/register', {
      method: 'POST',
      body: JSON.stringify({ phone, code, ...(name ? { name } : {}) }),
    })
    teardownSession()
    if (user) {
      set({ user })
      return
    }
    let fallback: User | null = null
    try {
      fallback = (await apiFetch<User | null>('/auth/me')) ?? null
    } catch {
      fallback = (await apiFetch<User | null>('/auth/session')) ?? null
    }
    set({ user: fallback ?? null })
  },

  logout: async () => {
    await apiFetch('/auth/logout', { method: 'POST' })
    teardownSession()
    set({ user: null })
  },
}))
