// The active-org rehydration guard (src/stores/org.ts readStored): a persisted
// id the org-guard cannot answer for must not come back to life on reload.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ACTIVE_ORG_KEY } from '@/lib/constants'

const UUID = '11111111-1111-4111-8111-111111111111'

/** `activeOrgId` is computed once, at store creation, so watching the guard run
 *  means a fresh import — resetModules + dynamic import is the only seam. */
async function rehydrate(stored: string | null): Promise<string | null> {
  localStorage.clear()
  if (stored !== null) localStorage.setItem(ACTIVE_ORG_KEY, stored)
  vi.resetModules()
  const { useOrg } = await import('./org')
  return useOrg.getState().activeOrgId
}

describe('useOrg active-org rehydration', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    vi.resetModules()
    localStorage.clear()
  })

  it('keeps a uuid-shaped persisted org', async () => {
    await expect(rehydrate(UUID)).resolves.toBe(UUID)
  })

  it('drops a non-uuid persisted org and clears the stale key', async () => {
    // 'org_acme…' is the shape the mock seeded before org ids became uuid
    // columns — exactly the value that would 400 on every org-scoped call.
    await expect(rehydrate('org_acme000000000000000000')).resolves.toBeNull()
    expect(localStorage.getItem(ACTIVE_ORG_KEY)).toBeNull()
  })

  it('starts with no active org when nothing is stored', async () => {
    await expect(rehydrate(null)).resolves.toBeNull()
    expect(localStorage.getItem(ACTIVE_ORG_KEY)).toBeNull()
  })
})
