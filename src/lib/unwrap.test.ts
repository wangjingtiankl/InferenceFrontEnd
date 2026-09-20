// @ts-nocheck — optional tests, requires vitest to run; typecheck skips this file
import { describe, it, expect } from 'vitest'
import { shortId, shortIdMiddle, idDisplayProps } from './unwrap'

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
  it('idDisplayProps returns short/full/title', () => {
    const p = idDisplayProps('0123456789abcdef')
    expect(p.short).toBe('01234567')
    expect(p.full).toBe('0123456789abcdef')
    expect(p.title).toBe('0123456789abcdef')
  })
})
