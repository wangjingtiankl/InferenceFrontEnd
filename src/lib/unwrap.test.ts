// @ts-nocheck — optional tests, requires vitest to run; typecheck skips this file
import { describe, it, expect } from 'vitest'
import { pickArray, unwrapArray, unwrapSingleton, unwrapEnvelope, unwrapPaginated, formatDate, shortId, shortIdMiddle, unwrapPlaintextKey } from './unwrap'

describe('unwrap contract', () => {
  it('pickArray handles bare array', () => {
    expect(pickArray([{ id: '1' }], 'models')).toEqual([{ id: '1' }])
  })
  it('pickArray handles {models}', () => {
    expect(pickArray({ models: [{ id: 'a' }] }, 'models')).toEqual([{ id: 'a' }])
  })
  it('pickArray handles {data: []}', () => {
    expect(pickArray({ data: [{ id: 'x' }] }, 'models')).toEqual([{ id: 'x' }])
  })
  it('pickArray handles {data:{models}}', () => {
    expect(pickArray({ data: { models: [{ id: 'm' }] } }, 'models')).toEqual([{ id: 'm' }])
  })
  it('pickArray handles {data:{data:[]}} double nested', () => {
    expect(pickArray({ data: { data: [{ id: 'd' }] } }, 'models')).toEqual([{ id: 'd' }])
  })
  it('pickArray handles {success, data:{datasets}}', () => {
    expect(pickArray({ success: true, data: { datasets: [{ id: 'ds' }] } }, 'datasets')).toEqual([{ id: 'ds' }])
  })
  it('pickArray handles 4-level {data:{data:{datasets}}}', () => {
    expect(pickArray({ data: { data: { datasets: [{ id: 'deep' }] } } }, 'datasets')).toEqual([{ id: 'deep' }])
  })
  it('unwrapArray tries multiple keys', () => {
    expect(unwrapArray({ data: { keys: [{ id: 'k1' }] } }, ['models', 'keys'])).toEqual([{ id: 'k1' }])
  })
  it('unwrapEnvelope peels {success,data}', () => {
    expect(unwrapEnvelope({ success: true, data: { hello: 1 } })).toEqual({ hello: 1 })
  })
  it('unwrapEnvelope peels double data', () => {
    expect(unwrapEnvelope({ data: { data: [1, 2] } })).toEqual([1, 2])
  })
  it('unwrapSingleton handles {version}', () => {
    expect(unwrapSingleton({ version: { id: 'v1', lineageType: 'upload' } }, 'version')).toEqual({ id: 'v1', lineageType: 'upload' })
  })
  it('unwrapSingleton handles bare {id}', () => {
    expect(unwrapSingleton({ id: 'v2', lineageType: 'upload' })).toEqual({ id: 'v2', lineageType: 'upload' })
  })
  it('unwrapSingleton handles {data:{id}}', () => {
    expect(unwrapSingleton({ data: { id: 'v3', lineageType: 'upload' } })).toEqual({ id: 'v3', lineageType: 'upload' })
  })
  it('unwrapSingleton handles {data:{version}}', () => {
    expect(unwrapSingleton({ data: { version: { id: 'v4' } } }, 'version')).toEqual({ id: 'v4' })
  })
  it('unwrapPaginated extracts items and total', () => {
    expect(unwrapPaginated({ datasets: [{ id: 'a' }], total: 10 }, 'datasets')).toEqual({ items: [{ id: 'a' }], total: 10 })
    expect(unwrapPaginated({ data: [{ id: 'b' }], total: 5 }, 'data')).toEqual({ items: [{ id: 'b' }], total: 5 })
  })
  it('unwrapPlaintextKey handles both shapes', () => {
    expect(unwrapPlaintextKey({ key: 'sk-abc' })).toBe('sk-abc')
    expect(unwrapPlaintextKey({ data: { key: 'sk-xyz' } })).toBe('sk-xyz')
    expect(unwrapPlaintextKey({ key: 'not-sk' })).toBe(null)
  })
  it('formatDate is deterministic UTC', () => {
    // 2024-01-02T15:04:05Z -> 2024-01-02 15:04 UTC
    expect(formatDate('2024-01-02T15:04:05.000Z')).toBe('2024-01-02 15:04')
    expect(formatDate(null)).toBe('—')
    expect(formatDate('not-a-date')).toBe('not-a-date')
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
})
