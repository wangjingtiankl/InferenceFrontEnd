// GPU band rates — INVARIANTS only.
//
// The numbers are the platform's, not the console's: they arrive in
// `src/lib/gpuBands.generated.ts`, written by the backend's
// `scripts/gpu-band-rates.ts` from `DEFAULT_PRICING_TABLE`, and the console's
// `pnpm check:gpu-bands` fails when the committed artifact drifts from the
// platform. Pinning the rates here would be a second hand-kept price table, so
// this suite asserts the shape of the table, never its numbers.
import { describe, expect, it } from 'vitest'
import { GPU_BANDS, GPU_BAND_ORDER } from './gpuBands'

describe('GPU band rates', () => {
  it('covers exactly the five published bands', () => {
    expect(Object.keys(GPU_BANDS).sort()).toEqual(['24G', '48G', '80G', '80G-H', '96G'])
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
