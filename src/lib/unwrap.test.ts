// @ts-nocheck — optional tests, requires vitest to run; typecheck skips this file
import { describe, it, expect } from 'vitest'
import { copyText, shortId, shortIdMiddle } from './unwrap'

describe('pure view helpers', () => {
  it('shortId truncates', () => {
    expect(shortId('0123456789abcdef')).toBe('01234567')
    expect(shortId('short')).toBe('short')
    expect(shortId(null)).toBe('—')
  })
  it('shortIdMiddle preserves head and tail', () => {
    expect(shortIdMiddle('0123456789abcdef')).toBe('0123…cdef')
    expect(shortIdMiddle('short')).toBe('short')
  })
})

// 2026-11-15 review: five call sites called navigator.clipboard.writeText directly,
// which throws/rejects in a non-secure context (navigator.clipboard is undefined).
// copyText is the single clipboard entry point — it owns the textarea fallback and
// must always RESOLVE (boolean), never reject.
describe('copyText — the single clipboard entry point', () => {
  it('resolves false without throwing when navigator.clipboard is missing (non-secure context)', async () => {
    const prev = navigator.clipboard
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    try {
      // jsdom has no document.execCommand either, so the fallback fails and the
      // contract under test is: the call resolves falsey instead of rejecting.
      await expect(copyText('togence')).resolves.toBe(false)
    } finally {
      Object.defineProperty(navigator, 'clipboard', { value: prev, configurable: true })
    }
  })
})
