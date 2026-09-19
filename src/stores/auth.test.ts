// Regression: refresh() must not flip `loading` when a user is already loaded.
// AuthGate re-runs refresh() on every route change; setting loading makes
// Protected show a full-screen spinner and unmount the whole Layout subtree.

import { describe, it, expect, vi, afterEach } from 'vitest'
import { useAuth } from '@/stores/auth'

function mockFetchJson(json: unknown) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: {
      get: (name: string) => (name.toLowerCase() === 'content-type' ? 'application/json' : null),
    },
    json: async () => json,
    text: async () => '',
  } as unknown as Response)
}

describe('useAuth.refresh', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
    useAuth.setState({ user: null, loading: true, error: null })
  })

  it('silent revalidation: keeps loading=false when a user is already loaded', async () => {
    const user = { id: 'u1', email: 'a@b.c' }
    useAuth.setState({ user, loading: false, error: null })
    // Real wire: {success, data:{user}} — the store digs .user after the
    // standard envelope peel.
    globalThis.fetch = mockFetchJson({ success: true, data: { user } }) as unknown as typeof fetch

    const p = useAuth.getState().refresh()
    // Synchronous portion must not set loading — that is what unmounted Layout per navigation.
    expect(useAuth.getState().loading).toBe(false)
    await p
    expect(useAuth.getState().loading).toBe(false)
    expect(useAuth.getState().user).toEqual(user)
  })

  it('first load: sets loading while no user is known', async () => {
    const user = { id: 'u1', email: 'a@b.c' }
    useAuth.setState({ user: null, loading: false, error: null })
    globalThis.fetch = mockFetchJson({ success: true, data: { user } }) as unknown as typeof fetch

    const p = useAuth.getState().refresh()
    expect(useAuth.getState().loading).toBe(true)
    await p
    expect(useAuth.getState().loading).toBe(false)
    expect(useAuth.getState().user).toEqual(user)
  })
})
