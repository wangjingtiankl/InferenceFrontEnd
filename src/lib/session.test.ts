// teardownSession — the single owner of tenant-bound client-state cleanup.
// Asserts every residue class from the B3 audit is wiped: org store, active
// org pointer, stored gateway keys (session + legacy local copies), multipart
// resume entries, and the TanStack cache.
import { beforeEach, describe, expect, it } from 'vitest'
import { purgeLegacyApiKeys, teardownSession } from './session'
import { qc } from './queryClient'
import { useOrg } from '@/stores/org'
import { ACTIVE_ORG_KEY } from './constants'
import { getStoredApiKey, setStoredApiKey } from './utils'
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

  it('removes stored gateway keys from sessionStorage AND legacy localStorage', () => {
    setStoredApiKey(ORG.id, 'sk-abcdefghijklmnop')
    localStorage.setItem('inference_api_key', JSON.stringify({ [ORG.id]: 'sk-legacylegacy00' }))
    localStorage.setItem('inference_api_key:org-legacy', 'sk-legacylegacy00')

    teardownSession()

    expect(getStoredApiKey(ORG.id)).toBeNull()
    expect(sessionStorage.getItem('inference_api_key:org-1')).toBeNull()
    expect(localStorage.getItem('inference_api_key')).toBeNull()
    expect(localStorage.getItem('inference_api_key:org-legacy')).toBeNull()
  })

  it('removes multipart upload resume entries', () => {
    localStorage.setItem('upload:mpu:deadbeef', '{}')
    localStorage.setItem('unrelated_key', 'keep')

    teardownSession()

    expect(localStorage.getItem('upload:mpu:deadbeef')).toBeNull()
    expect(localStorage.getItem('unrelated_key')).toBe('keep')
  })

  it('clears the query cache so no org data survives logout', () => {
    qc.setQueryData(modelsKeys.list(ORG.id), [{ id: 'm1' }])

    teardownSession()

    expect(qc.getQueryData(modelsKeys.list(ORG.id))).toBeUndefined()
  })
})

describe('purgeLegacyApiKeys', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('removes the legacy localStorage map but leaves sessionStorage keys alone', () => {
    localStorage.setItem('inference_api_key', JSON.stringify({ 'org-1': 'sk-legacylegacy00' }))
    localStorage.setItem('inference_api_key:org-stray', 'sk-straystraystray')
    setStoredApiKey(ORG.id, 'sk-abcdefghijklmnop')

    purgeLegacyApiKeys()

    expect(localStorage.getItem('inference_api_key')).toBeNull()
    expect(localStorage.getItem('inference_api_key:org-stray')).toBeNull()
    expect(getStoredApiKey(ORG.id)).toBe('sk-abcdefghijklmnop')
  })
})
