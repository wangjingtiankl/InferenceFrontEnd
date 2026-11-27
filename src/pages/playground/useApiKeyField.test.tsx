// useApiKeyField — gateway key lifecycle: sessionStorage init with demo-key
// fallback, the shape gate on save (gh #78: length only, never the platform's
// prefix), saved-pill flip, demo-key restore.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { getStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { renderHook, ORG } from '@/test/testkit'
import { useApiKeyField } from './useApiKeyField'

vi.mock('./shared', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./shared')>()
  return { ...actual, MOCK_DEMO_KEY: 'sk-demokeydemokeydemo1' }
})

describe('useApiKeyField', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('initializes from sessionStorage and validates the sk-* shape', () => {
    setStoredApiKey(ORG.id, 'sk-storedstoredstored1')
    const { result } = renderHook(() => useApiKeyField(ORG.id))
    expect(result.current.apiKey).toBe('sk-storedstoredstored1')
    expect(result.current.storedKey).toBe('sk-storedstoredstored1')
    expect(result.current.isValidSk).toBe(true)
  })

  it('falls back to the demo key when nothing is stored, empty without an org', () => {
    expect(renderHook(() => useApiKeyField(ORG.id)).result.current.apiKey).toBe('sk-demokeydemokeydemo1')
    expect(renderHook(() => useApiKeyField(null)).result.current.apiKey).toBe('')
  })

  it('save persists only valid sk-* keys and flips the saved pill', () => {
    const { result } = renderHook(() => useApiKeyField(ORG.id))

    act(() => {
      result.current.setApiKey('short')
    })
    act(() => {
      result.current.save()
    })
    expect(result.current.saved).toBe(false)
    expect(getStoredApiKey(ORG.id)).toBeNull()

    act(() => {
      result.current.setApiKey('sk-validkeyvalidkey12')
    })
    act(() => {
      result.current.save()
    })
    expect(result.current.saved).toBe(true)
    expect(getStoredApiKey(ORG.id)).toBe('sk-validkeyvalidkey12')
  })

  it('accepts the prefix the platform actually mints and rejects a pasted public prefix', () => {
    // gh #78: prod keys start `sk_` (the backend's configured prefix), and the row
    // shows an 8-char public prefix that is not a usable secret.
    const { result } = renderHook(() => useApiKeyField(ORG.id))

    act(() => {
      result.current.setApiKey('sk_AbCdEfGhIjKlMnOpQrStUvWx')
    })
    expect(result.current.isValidSk).toBe(true)
    act(() => {
      result.current.save()
    })
    expect(getStoredApiKey(ORG.id)).toBe('sk_AbCdEfGhIjKlMnOpQrStUvWx')

    act(() => {
      result.current.setApiKey('sk_AbCd')
    })
    expect(result.current.isValidSk).toBe(false)
    act(() => {
      result.current.save()
    })
    expect(getStoredApiKey(ORG.id)).toBe('sk_AbCdEfGhIjKlMnOpQrStUvWx')
  })

  it('restoreDemoKey swaps the demo key into state and storage', () => {
    setStoredApiKey(ORG.id, 'sk-storedstoredstored1')
    const { result } = renderHook(() => useApiKeyField(ORG.id))
    act(() => {
      result.current.restoreDemoKey()
    })
    expect(result.current.apiKey).toBe('sk-demokeydemokeydemo1')
    expect(getStoredApiKey(ORG.id)).toBe('sk-demokeydemokeydemo1')
  })
})
