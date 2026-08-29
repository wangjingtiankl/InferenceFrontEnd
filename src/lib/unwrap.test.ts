// @ts-nocheck — optional tests, requires vitest to run; typecheck skips this file
import { describe, it, expect } from 'vitest'
import { formatDate, formatDateTime, shortId, shortIdMiddle, idDisplayProps, copyText, formatRelativeTime } from './unwrap'

describe('pure view helpers', () => {
  it('formatDate is deterministic UTC', () => {
    expect(formatDate('2024-01-02T15:04:05.000Z')).toBe('2024-01-02 15:04')
    expect(formatDate(null)).toBe('—')
    expect(formatDate('not-a-date')).toBe('not-a-date')
  })
  it('formatDateTime is deterministic UTC', () => {
    expect(formatDateTime('2024-01-02T15:04:05.000Z')).toBe('2024-01-02 15:04:05 UTC')
    expect(formatDateTime(null)).toBe('—')
  })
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
  it('formatRelativeTime handles labels', () => {
    const { label, title } = formatRelativeTime(null)
    expect(label).toBe('—')
    expect(title).toBe('')
    const now = new Date().toISOString()
    const rel = formatRelativeTime(now)
    expect(typeof rel.label).toBe('string')
    expect(typeof rel.title).toBe('string')
  })
})
