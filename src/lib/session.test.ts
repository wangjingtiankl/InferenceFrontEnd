// teardownSession — the single owner of tenant-bound client-state cleanup.
// Asserts every residue class from the B3 audit is wiped: org store, active
// org pointer, stored gateway keys (sessionStorage + localStorage), multipart
// resume entries, and the TanStack cache.
import { beforeEach, describe, expect, it } from 'vitest'
import { teardownSession } from './session'
import { qc } from './queryClient'
import { useOrg } from '@/stores/org'
import { ACTIVE_ORG_KEY } from './constants'
import { getStoredApiKey, setStoredApiKey } from './utils'
import { SK, apiKeyKey, grantClaimedKey, mpuKey } from './storageKeys'
import { modelsKeys } from '@/lib/resources/models'
import type { Org } from '@/types/api'

const ORG: Org = { id: 'org-1', name: 'Org One', slug: 'org-one' }

describe('teardownSession', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    qc.clear()
    useOrg.setState({ orgs: [], activeOrgId: null, loading: true, error: null })
  })

  it('clears org store and the persisted active org', () => {
    useOrg.setState({ orgs: [ORG], activeOrgId: ORG.id })
    localStorage.setItem(ACTIVE_ORG_KEY, ORG.id)

    teardownSession()

    expect(useOrg.getState().orgs).toEqual([])
    expect(useOrg.getState().activeOrgId).toBeNull()
    expect(localStorage.getItem(ACTIVE_ORG_KEY)).toBeNull()
  })

  it('removes stored gateway keys from sessionStorage AND localStorage', () => {
    setStoredApiKey(ORG.id, 'sk-abcdefghijklmnop')
    localStorage.setItem(apiKeyKey('org-legacy'), 'sk-legacylegacy00')

    teardownSession()

    expect(getStoredApiKey(ORG.id)).toBeNull()
    expect(sessionStorage.getItem(apiKeyKey('org-1'))).toBeNull()
    expect(localStorage.getItem(apiKeyKey('org-legacy'))).toBeNull()
  })

  it('removes multipart upload resume entries', () => {
    localStorage.setItem(mpuKey('deadbeef'), '{}')
    localStorage.setItem('unrelated_key', 'keep')

    teardownSession()

    expect(localStorage.getItem(mpuKey('deadbeef'))).toBeNull()
    expect(localStorage.getItem('unrelated_key')).toBe('keep')
  })

  it('keeps prefs-class keys (theme/locale/grant latches) across teardown', () => {
    localStorage.setItem(SK.theme, 'dark')
    localStorage.setItem(SK.locale, 'en')
    localStorage.setItem(SK.acquisitionEntry, 'partner')
    localStorage.setItem(grantClaimedKey(ORG.id), 'stamp')
    localStorage.setItem(SK.storeVersion, '1')

    teardownSession()

    expect(localStorage.getItem(SK.theme)).toBe('dark')
    expect(localStorage.getItem(SK.locale)).toBe('en')
    expect(localStorage.getItem(SK.acquisitionEntry)).toBe('partner')
    expect(localStorage.getItem(grantClaimedKey(ORG.id))).toBe('stamp')
    expect(localStorage.getItem(SK.storeVersion)).toBe('1')
  })

  it('clears the query cache so no org data survives logout', () => {
    qc.setQueryData(modelsKeys.list(ORG.id), [{ id: 'm1' }])

    teardownSession()

    expect(qc.getQueryData(modelsKeys.list(ORG.id))).toBeUndefined()
  })
})
