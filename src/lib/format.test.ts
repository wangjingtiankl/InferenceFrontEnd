import { describe, expect, it } from 'vitest'
import { formatPrice } from './format'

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
