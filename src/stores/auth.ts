import { create } from 'zustand'
import { apiFetch } from '@/lib/api'
import { teardownSession } from '@/lib/session'
import type { User } from '@/types/api'

type AuthState = {
  user: User | null
  loading: boolean
  refresh: () => Promise<void>
  sendPhoneCode: (phone: string) => Promise<PhoneCodeResult>
  loginWithPhone: (phone: string, code: string) => Promise<void>
  registerWithPhone: (phone: string, code: string, name?: string) => Promise<void>
  logout: () => Promise<void>
}

type PhoneCodeResult = { phone: string; expiresAt: string; devCode?: string }

async function fetchUser(path: string, init?: RequestInit): Promise<User | null> {
  return (await apiFetch<{ user: User | null }>(path, init)).user ?? null
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  loading: true,

  refresh: async () => {
    set({ loading: get().user == null })
    try {
      const user = await fetchUser('/auth/me')
      if (user == null) teardownSession()
      set({ user, loading: false })
    } catch (e) {
      if ((e as { status?: number }).status === 401 || (e instanceof Error && e.message.includes('401'))) {
        teardownSession()
        set({ user: null, loading: false })
      } else {
        set({ loading: false })
      }
    }
  },

  sendPhoneCode: async (phone) => {
    return apiFetch<PhoneCodeResult>('/auth/phone/send-code', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    })
  },

  loginWithPhone: async (phone, code) => {
    const user = await fetchUser('/auth/phone/login', {
      method: 'POST',
      body: JSON.stringify({ phone, code }),
    })
    teardownSession()
    if (user) {
      set({ user })
      return
    }
    set({ user: await fetchUser('/auth/me') })
  },

  registerWithPhone: async (phone, code, name) => {
    const user = await fetchUser('/auth/phone/register', {
      method: 'POST',
      body: JSON.stringify({ phone, code, ...(name ? { name } : {}) }),
    })
    teardownSession()
    if (user) {
      set({ user })
      return
    }
    set({ user: await fetchUser('/auth/me') })
  },

  logout: async () => {
    await apiFetch('/auth/logout', { method: 'POST' })
    teardownSession()
    set({ user: null })
  },
}))
