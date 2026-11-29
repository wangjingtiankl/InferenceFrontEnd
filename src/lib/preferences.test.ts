import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  onPreferenceStorageFailure,
  readBooleanPreference,
  readPreference,
  writeBooleanPreference,
  writePreference,
  type PreferenceStorageFailure,
} from '@/lib/preferences'
import { SK } from '@/lib/storageKeys'

describe('preferences — best-effort storage policy (#88)', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reads and writes string and boolean preferences when storage is available', () => {
    expect(readPreference(SK.deployExpert)).toBeNull()
    expect(readBooleanPreference(SK.deployExpert, false)).toBe(false)

    expect(writeBooleanPreference(SK.deployExpert, true)).toEqual({ ok: true })
    expect(localStorage.getItem(SK.deployExpert)).toBe('true')
    expect(readBooleanPreference(SK.deployExpert, false)).toBe(true)

    expect(writePreference(SK.deployExpert, 'false')).toEqual({ ok: true })
    expect(readBooleanPreference(SK.deployExpert, true)).toBe(false)
  })

  it('returns { ok: false, error } and emits observable diagnostics when setItem throws', () => {
    const quotaErr = new DOMException('QuotaExceededError', 'QuotaExceededError')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw quotaErr
    })
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const observed: PreferenceStorageFailure[] = []
    const unsubscribe = onPreferenceStorageFailure((f) => observed.push(f))

    try {
      const result = writeBooleanPreference(SK.deployExpert, true)
      expect(result).toEqual({ ok: false, error: quotaErr })
      expect(warnSpy).toHaveBeenCalledTimes(1)
      expect(warnSpy.mock.calls[0]?.[0]).toContain(SK.deployExpert)
      expect(warnSpy.mock.calls[0]?.[1]).toBe(quotaErr)
      expect(observed).toEqual([{ operation: 'write', key: SK.deployExpert, error: quotaErr }])
    } finally {
      unsubscribe()
    }
  })

  it('falls back safely and emits observable diagnostics when getItem throws', () => {
    const secErr = new DOMException('Storage blocked', 'SecurityError')
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw secErr
    })
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const observed: PreferenceStorageFailure[] = []
    const unsubscribe = onPreferenceStorageFailure((f) => observed.push(f))

    try {
      expect(readBooleanPreference(SK.deployExpert, false)).toBe(false)
      expect(readBooleanPreference(SK.deployExpert, true)).toBe(true)
      expect(warnSpy).toHaveBeenCalledTimes(2)
      expect(observed).toHaveLength(2)
      expect(observed[0]).toEqual({ operation: 'read', key: SK.deployExpert, error: secErr })
    } finally {
      unsubscribe()
    }
  })

  it('keeps storage best-effort and notifies listeners when console.warn throws', () => {
    const quotaErr = new DOMException('QuotaExceededError', 'QuotaExceededError')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw quotaErr
    })
    vi.spyOn(console, 'warn').mockImplementation(() => {
      throw new Error('console unavailable')
    })
    const listener = vi.fn()
    const unsubscribe = onPreferenceStorageFailure(listener)

    try {
      expect(writePreference(SK.deployExpert, 'true')).toEqual({ ok: false, error: quotaErr })
      expect(listener).toHaveBeenCalledTimes(1)
      expect(listener).toHaveBeenCalledWith({ operation: 'write', key: SK.deployExpert, error: quotaErr })
    } finally {
      unsubscribe()
    }
  })

  it('suppresses recursive diagnostics when a listener triggers another storage failure', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('disk full')
    })
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const recursive = vi.fn(() => writePreference(SK.deployExpert, 'false'))
    const observer = vi.fn()
    const unsubscribeRecursive = onPreferenceStorageFailure(recursive)
    const unsubscribeObserver = onPreferenceStorageFailure(observer)

    try {
      expect(writePreference(SK.deployExpert, 'true')).toEqual({ ok: false, error: expect.any(Error) })
      expect(recursive).toHaveBeenCalledTimes(1)
      expect(observer).toHaveBeenCalledTimes(1)
      expect(warnSpy).toHaveBeenCalledTimes(1)
    } finally {
      unsubscribeRecursive()
      unsubscribeObserver()
    }
  })

  it('isolates throwing listeners and continues notifying the remaining observers', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('disk full')
    })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const throwing = vi.fn(() => {
      throw new Error('observer failed')
    })
    const observer = vi.fn()
    const unsubscribeThrowing = onPreferenceStorageFailure(throwing)
    const unsubscribeObserver = onPreferenceStorageFailure(observer)

    try {
      expect(writePreference(SK.deployExpert, 'true')).toEqual({ ok: false, error: expect.any(Error) })
      expect(throwing).toHaveBeenCalledTimes(1)
      expect(observer).toHaveBeenCalledTimes(1)
    } finally {
      unsubscribeThrowing()
      unsubscribeObserver()
    }
  })

  it('stops notifying after unsubscribe', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('disk full')
    })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const listener = vi.fn()
    const unsubscribe = onPreferenceStorageFailure(listener)
    unsubscribe()

    writeBooleanPreference(SK.deployExpert, true)
    expect(listener).not.toHaveBeenCalled()
  })
})
