import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { getStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { renderHook, ORG } from '@/test/testkit'
import { useApiKeyField } from './useApiKeyField'

vi.mock('./shared', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./shared')>()
  return { ...actual, MOCK_DEMO_KEY: 'sk_demokeydemokeydemo1' }
})

describe('useApiKeyField', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('initializes from sessionStorage and accepts a full-length key', () => {
    setStoredApiKey(ORG.id, 'sk_storedstoredstored1')
    const { result } = renderHook(() => useApiKeyField(ORG.id))
    expect(result.current.apiKey).toBe('sk_storedstoredstored1')
    expect(result.current.storedKey).toBe('sk_storedstoredstored1')
    expect(result.current.isValidSk).toBe(true)
  })

  it('falls back to the demo key when nothing is stored, empty without an org', () => {
    expect(renderHook(() => useApiKeyField(ORG.id)).result.current.apiKey).toBe('sk_demokeydemokeydemo1')
    expect(renderHook(() => useApiKeyField(null)).result.current.apiKey).toBe('')
  })

  it('save persists only full-length keys and flips the saved pill', () => {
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
      result.current.setApiKey('sk_validkeyvalidkey12')
    })
    act(() => {
      result.current.save()
    })
    expect(result.current.saved).toBe(true)
    expect(getStoredApiKey(ORG.id)).toBe('sk_validkeyvalidkey12')
  })

  it('accepts the prefix the platform actually mints and rejects a pasted public prefix', () => {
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
    setStoredApiKey(ORG.id, 'sk_storedstoredstored1')
    const { result } = renderHook(() => useApiKeyField(ORG.id))
    act(() => {
      result.current.restoreDemoKey()
    })
    expect(result.current.apiKey).toBe('sk_demokeydemokeydemo1')
    expect(getStoredApiKey(ORG.id)).toBe('sk_demokeydemokeydemo1')
  })
})
