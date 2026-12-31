import { describe, expect, it } from 'vitest'
import { formatPrice, formatScore } from './format'

describe('formatScore — comparison score precision', () => {
  it('keeps enough precision that displayed values subtract to the displayed delta', () => {
    expect(formatScore(0.625)).toBe('0.625')
    expect(formatScore(0.75)).toBe('0.75')
    expect(formatScore(-0.125)).toBe('-0.125')
    expect(formatScore(0.58)).toBe('0.58')
    expect(formatScore(1)).toBe('1')
    expect(formatScore(0)).toBe('0')
    expect(formatScore(Number.NaN)).toBe('—')
  })
})

describe('formatPrice — currency precision', () => {
  it('keeps sub-yuan charges exact instead of rounding them to ¥0.00', () => {
    expect(formatPrice(0.002)).toContain('0.002')
    expect(formatPrice(0.002, { locale: 'en' })).toContain('0.002')
  })

  it('normal amounts keep two fraction digits', () => {
    expect(formatPrice(12.3456)).toContain('12.35')
    expect(formatPrice(12.3456)).not.toContain('12.3456')
    expect(formatPrice(0.5)).toContain('0.50')
    expect(formatPrice(0)).toContain('0.00')
  })

  it('non-finite values render an em dash', () => {
    expect(formatPrice(Number.NaN)).toBe('—')
  })
})
