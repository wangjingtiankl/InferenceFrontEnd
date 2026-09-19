// Stored gateway-key helpers — sessionStorage-scoped, one flat key per org.
// Guards the B3 invariants: keys never land in localStorage and removal only
// drops the one org's slot.
import { beforeEach, describe, expect, it } from 'vitest'
import { getStoredApiKey, removeStoredApiKey, setStoredApiKey } from './utils'

describe('stored api key helpers', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('round-trips a key per org and isolates orgs from each other', () => {
    setStoredApiKey('org-a', 'sk-aaaaaaaaaaaaaaaa')
    setStoredApiKey('org-b', 'sk-bbbbbbbbbbbbbbbb')

    expect(getStoredApiKey('org-a')).toBe('sk-aaaaaaaaaaaaaaaa')
    expect(getStoredApiKey('org-b')).toBe('sk-bbbbbbbbbbbbbbbb')
    expect(getStoredApiKey('org-c')).toBeNull()
  })

  it('stores in sessionStorage, never localStorage', () => {
    setStoredApiKey('org-a', 'sk-aaaaaaaaaaaaaaaa')

    expect(sessionStorage.getItem('inference_api_key:org-a')).toBe('sk-aaaaaaaaaaaaaaaa')
    expect(localStorage.getItem('inference_api_key:org-a')).toBeNull()
    expect(localStorage.getItem('inference_api_key')).toBeNull()
  })

  it('removeStoredApiKey drops only that org slot', () => {
    setStoredApiKey('org-a', 'sk-aaaaaaaaaaaaaaaa')
    setStoredApiKey('org-b', 'sk-bbbbbbbbbbbbbbbb')

    removeStoredApiKey('org-a')

    expect(getStoredApiKey('org-a')).toBeNull()
    expect(getStoredApiKey('org-b')).toBe('sk-bbbbbbbbbbbbbbbb')
  })

  it('removeStoredApiKey on empty storage is a no-op', () => {
    expect(() => removeStoredApiKey('org-a')).not.toThrow()
  })
})
