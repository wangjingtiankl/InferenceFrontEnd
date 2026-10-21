import { describe, expect, it } from 'vitest'
import { GPU_BANDS, GPU_BAND_ORDER } from './gpuBands'

describe('published rate card', () => {
  it('publishes the five bands at the ADR-0036 rates, cheapest first', () => {
    expect(GPU_BAND_ORDER).toEqual(['24G', '48G', '80G', '96G', '80G-H'])
    expect(GPU_BAND_ORDER.map((k) => [k, GPU_BANDS[k].rateCnyPerCardHour])).toEqual([
      ['24G', 2.6],
      ['48G', 5.5],
      ['80G', 18],
      // 96G carries the 80G rate on purpose: the 2026-10-16 split gave 96 GB cards
      // their own floor without moving anyone's bill.
      ['96G', 18],
      ['80G-H', 33],
    ])
  })
})
