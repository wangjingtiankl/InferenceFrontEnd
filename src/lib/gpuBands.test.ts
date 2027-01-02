import { describe, expect, it } from 'vitest'
import { GPU_BANDS, GPU_BAND_ORDER } from './gpuBands'

describe('GPU band rates', () => {
  it('covers exactly the thirteen published bands', () => {
    expect(Object.keys(GPU_BANDS).sort()).toEqual([
      '11G',
      '12G',
      '12G-L',
      '24G',
      '24G-A',
      '32G',
      '32G-V',
      '48G',
      '80G',
      '80G-H',
      '84G',
      '96G',
      '96G-P',
    ])
  })

  it('every band carries a finite positive card-hour rate', () => {
    for (const band of GPU_BAND_ORDER) {
      const rate = GPU_BANDS[band]
      expect(Number.isFinite(rate), `${band} rate is not finite`).toBe(true)
      expect(rate, `${band} rate is not positive`).toBeGreaterThan(0)
    }
  })

  it('the order runs cheapest → most expensive', () => {
    const rates = GPU_BAND_ORDER.map((band) => GPU_BANDS[band])
    expect(rates).toEqual([...rates].sort((a, b) => a - b))
  })

  it('the order names every band exactly once', () => {
    expect([...GPU_BAND_ORDER].sort()).toEqual(Object.keys(GPU_BANDS).sort())
  })
})
