// storageKeys — pins the persisted-key contract: namespace, tenant/prefs
// retention split, and the v0 → v1 namespace migration (carry durable prefs,
// drop the unprefixed generation, stamp the version).
import { beforeEach, describe, expect, it } from 'vitest'
import {
  SK,
  TENANT_KEY_PREFIXES,
  apiKeyKey,
  grantClaimedKey,
  migrateLegacyStorage,
  mpuKey,
} from './storageKeys'

describe('registry', () => {
  it('every fixed key and factory lives under the togence: namespace', () => {
    for (const v of Object.values(SK)) expect(v.startsWith('togence:')).toBe(true)
    expect(apiKeyKey('o1')).toBe('togence:api-key:o1')
    expect(mpuKey('abc')).toBe('togence:mpu:abc')
    expect(grantClaimedKey('o1')).toBe('togence:grant:o1')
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
    ]) {
      expect(localStorage.getItem(k)).toBeNull()
    }
    expect(sessionStorage.getItem('inference_api_key:org-9')).toBeNull()
    expect(sessionStorage.getItem('landing_announcement_closed')).toBeNull()
    expect(localStorage.getItem(SK.storeVersion)).toBe('1')
  })

  it('does not clobber an existing namespaced value with a legacy one', () => {
    localStorage.setItem('theme', 'dark')
    localStorage.setItem(SK.theme, 'light')

    migrateLegacyStorage()

    expect(localStorage.getItem(SK.theme)).toBe('light')
    expect(localStorage.getItem('theme')).toBeNull()
  })

  it('is idempotent — a stamped store skips the whole pass', () => {
    localStorage.setItem(SK.storeVersion, '1')
    localStorage.setItem('activeOrgId', 'org-stale')

    migrateLegacyStorage()

    expect(localStorage.getItem('activeOrgId')).toBe('org-stale')
    expect(localStorage.getItem(SK.activeOrg)).toBeNull()
  })

  it('leaves unrelated third-party keys untouched', () => {
    localStorage.setItem('someOtherApp:key', 'keep')

    migrateLegacyStorage()

    expect(localStorage.getItem('someOtherApp:key')).toBe('keep')
  })
})
