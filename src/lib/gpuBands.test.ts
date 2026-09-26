import { describe, expect, it } from 'vitest'
import { GPU_BANDS, GPU_BAND_ORDER, resolveGpuBand } from './gpuBands'

describe('published rate card', () => {
  it('publishes the four bands at the ADR-0036 rates, cheapest first', () => {
    expect(GPU_BAND_ORDER).toEqual(['24G', '48G', '80G', '80G-H'])
    expect(GPU_BAND_ORDER.map((k) => [k, GPU_BANDS[k].rateCnyPerCardHour])).toEqual([
      ['24G', 2.6],
      ['48G', 5.5],
      ['80G', 18],
      ['80G-H', 33],
    ])
  })

  it('resolves every published member card to a band', () => {
    const members: Array<[string, number, string]> = [
      ['RTX4090', 24576, '24G'],
      ['RTX4090D', 24576, '24G'],
      ['A10G', 24576, '24G'],
      ['RTX4090-48GB', 49152, '48G'],
      ['RTXA6000-48GB', 49152, '48G'],
      ['L20', 49152, '48G'],
      ['L40S', 49152, '48G'],
      ['A100-80GB', 81920, '80G'],
      ['A800-80GB', 81920, '80G'],
      ['H20', 98304, '80G'],
      ['H800-80GB', 81920, '80G'],
      ['H100-80GB', 81920, '80G-H'],
    ]
    for (const [id, vramMb, band] of members) {
      expect([id, resolveGpuBand(id, vramMb)?.key]).toEqual([id, band])
    }
  })

  it('bands an unnamed card by its VRAM floor and never infers the HBM band', () => {
    // The floor is the published band definition; an 80 GB card that is not a named
    // 80G-H member bills 80G, never ¥33.
    expect(resolveGpuBand('some-80gb-card', 81920)?.key).toBe('80G')
    expect(resolveGpuBand('L20-48G', 49152)?.key).toBe('48G')
    expect(resolveGpuBand('4090-24G', 24576)?.key).toBe('24G')
    expect(resolveGpuBand('h100-80gb', 81920)?.key).toBe('80G-H')
  })

  it('shows no band when the card size is unknown', () => {
    expect(resolveGpuBand('mystery', 0)).toBeUndefined()
    expect(resolveGpuBand('  ', Number.NaN)).toBeUndefined()
    expect(resolveGpuBand('tiny', 8 * 1024)).toBeUndefined()
  })
})
