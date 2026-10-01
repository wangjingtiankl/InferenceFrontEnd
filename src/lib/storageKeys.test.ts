// storageKeys — pins the persisted-key contract: namespace, tenant/prefs
// retention split, and the versioned migrations (v0 → v1 namespace adoption
// carrying durable prefs; v1 → v2 dropping the retired grant latches).
import { beforeEach, describe, expect, it } from 'vitest'
import {
  SK,
  TENANT_KEY_PREFIXES,
  apiKeyKey,
  migrateLegacyStorage,
  mpuKey,
  refBoundKey,
} from './storageKeys'

describe('registry', () => {
  it('every fixed key and factory lives under the togence: namespace', () => {
    for (const v of Object.values(SK)) expect(v.startsWith('togence:')).toBe(true)
    expect(apiKeyKey('o1')).toBe('togence:api-key:o1')
    expect(mpuKey('abc')).toBe('togence:mpu:abc')
    expect(refBoundKey('o1')).toBe('togence:ref-bound:o1')
    for (const p of TENANT_KEY_PREFIXES) expect(p.startsWith('togence:')).toBe(true)
  })
})

describe('migrateLegacyStorage (v0 → v1)', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('carries durable prefs to namespaced keys and drops the rest', () => {
    localStorage.setItem('activeOrgId', 'org-9')
    localStorage.setItem('theme', 'dark')
    localStorage.setItem('locale', 'en')
    localStorage.setItem('nav:collapsed', '{"a":true}')
    localStorage.setItem('deployments_expert', 'true')
    localStorage.setItem('acquisition:entry', 'partner')
    localStorage.setItem('acquisition:entry:source', 'x')
    localStorage.setItem('upload:mpu:deadbeef', '{}')
    localStorage.setItem('acquisition:grant:org-9', 'stamp')
    // the retired grant latch dies on the same pass (v1→v2 runs too)
    localStorage.setItem('togence:grant:o1', 'stamp')
    sessionStorage.setItem('inference_api_key:org-9', 'sk-aaaa')
    sessionStorage.setItem('landing_announcement_closed', 'true')

    migrateLegacyStorage()

    expect(localStorage.getItem(SK.activeOrg)).toBe('org-9')
    expect(localStorage.getItem(SK.theme)).toBe('dark')
    expect(localStorage.getItem(SK.locale)).toBe('en')
    // dropped generation
    for (const k of [
      'activeOrgId',
      'theme',
      'locale',
      'nav:collapsed',
      'deployments_expert',
      'acquisition:entry',
      'acquisition:entry:source',
      'upload:mpu:deadbeef',
      'acquisition:grant:org-9',
      'togence:grant:o1',
    ]) {
      expect(localStorage.getItem(k)).toBeNull()
    }
    expect(sessionStorage.getItem('inference_api_key:org-9')).toBeNull()
    expect(sessionStorage.getItem('landing_announcement_closed')).toBeNull()
    expect(localStorage.getItem(SK.storeVersion)).toBe('2')
  })

  it('does not clobber an existing namespaced value with a legacy one', () => {
    localStorage.setItem('theme', 'dark')
    localStorage.setItem(SK.theme, 'light')

    migrateLegacyStorage()

    expect(localStorage.getItem(SK.theme)).toBe('light')
    expect(localStorage.getItem('theme')).toBeNull()
  })

  it('is idempotent — a current-version store skips the whole pass', () => {
    localStorage.setItem(SK.storeVersion, '2')
    localStorage.setItem('activeOrgId', 'org-stale')
    localStorage.setItem('togence:grant:o1', 'stamp')

    migrateLegacyStorage()

    expect(localStorage.getItem('activeOrgId')).toBe('org-stale')
    expect(localStorage.getItem('togence:grant:o1')).toBe('stamp')
    expect(localStorage.getItem(SK.activeOrg)).toBeNull()
  })

  it('v1 → v2 drops the retired grant latches without re-running the v0 carry', () => {
    localStorage.setItem(SK.storeVersion, '1')
    localStorage.setItem('activeOrgId', 'org-stale') // v0 leftover — must NOT be carried now
    localStorage.setItem('togence:grant:o1', 'stamp')

    migrateLegacyStorage()

    expect(localStorage.getItem('togence:grant:o1')).toBeNull()
    expect(localStorage.getItem('activeOrgId')).toBe('org-stale')
    expect(localStorage.getItem(SK.activeOrg)).toBeNull()
    expect(localStorage.getItem(SK.storeVersion)).toBe('2')
  })

  it('leaves unrelated third-party keys untouched', () => {
    localStorage.setItem('someOtherApp:key', 'keep')

    migrateLegacyStorage()

    expect(localStorage.getItem('someOtherApp:key')).toBe('keep')
  })
})
