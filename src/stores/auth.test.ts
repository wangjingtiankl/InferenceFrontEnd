
import { describe, it, expect, vi, afterEach } from 'vitest'
import { useAuth } from '@/stores/auth'
import { mockFetchError, mockFetchJson } from '@/test/fetch-stub'

describe('useAuth.refresh', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
    useAuth.setState({ user: null, loading: true })
  })

  it('silent revalidation: keeps loading=false when a user is already loaded', async () => {
    const user = { id: 'u1', email: 'a@b.c' }
    useAuth.setState({ user, loading: false })
    globalThis.fetch = mockFetchJson({ success: true, data: { user } }) as unknown as typeof fetch

    const p = useAuth.getState().refresh()
    expect(useAuth.getState().loading).toBe(false)
    await p
    expect(useAuth.getState().loading).toBe(false)
    expect(useAuth.getState().user).toEqual(user)
  })

  it('transient network failure: keeps the already-loaded user', async () => {
    const user = { id: 'u1', email: 'a@b.c' }
    useAuth.setState({ user, loading: false })
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) as unknown as typeof fetch

    await useAuth.getState().refresh()
    expect(useAuth.getState().loading).toBe(false)
    expect(useAuth.getState().user).toEqual(user)
  })

  it('401: clears the user', async () => {
    const user = { id: 'u1', email: 'a@b.c' }
    useAuth.setState({ user, loading: false })
    globalThis.fetch = mockFetchError(
      { success: false, error: { code: 'auth.UNAUTHENTICATED', message: 'Unauthenticated' } },
      401,
    ) as unknown as typeof fetch

    await useAuth.getState().refresh()
    expect(useAuth.getState().loading).toBe(false)
    expect(useAuth.getState().user).toBeNull()
  })

  it('first load: sets loading while no user is known', async () => {
    const user = { id: 'u1', email: 'a@b.c' }
    useAuth.setState({ user: null, loading: false })
    globalThis.fetch = mockFetchJson({ success: true, data: { user } }) as unknown as typeof fetch

    const p = useAuth.getState().refresh()
    expect(useAuth.getState().loading).toBe(true)
    await p
    expect(useAuth.getState().loading).toBe(false)
    expect(useAuth.getState().user).toEqual(user)
  })
})
