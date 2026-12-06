import { describe, expect, it } from 'vitest'
import {
  lowestUsageFrom,
  menuConcurrency,
  menuContexts,
  menuSpeechConcurrency,
  menuSpeechSpeeds,
  menuSpeeds,
  reservedMenuArm,
  snapUsageFrom,
} from './reservedMenu'
import type { ReservedMenu } from '@/lib/resources/reservedEndpoints'

const MENU: ReservedMenu = {
  sellable: true,
  speeds: [
    { speedTps: 32, contexts: [{ contextLength: 4096, peakConcurrency: [2, 4] }] },
    { speedTps: 64, contexts: [{ contextLength: 8192, peakConcurrency: [4, 8] }] },
    {
      speedTps: 128,
      contexts: [
        { contextLength: 8192, peakConcurrency: [8, 16] },
        { contextLength: 16384, peakConcurrency: [16] },
      ],
    },
  ],
}

const SPEECH_MENU: ReservedMenu = {
  sellable: true,
  speeds: [
    { speedRtf: 1, peakConcurrency: [1, 2, 4] },
    { speedRtf: 2, peakConcurrency: [2, 4] },
  ],
}

describe('the reserved menu — the console only offers published rungs', () => {
  it('selects the lowest complete declaration for price hints and defaults', () => {
    expect(lowestUsageFrom(MENU)).toEqual({ speedTps: 32, contextLength: 4096, peakConcurrency: 2 })
    expect(lowestUsageFrom(SPEECH_MENU)).toEqual({ speedRtf: 1, peakConcurrency: 1 })
    expect(lowestUsageFrom({ sellable: false, speeds: [] })).toBeNull()
  })

  it('lists the rungs of the matrix, per speed and per context', () => {
    expect(menuSpeeds(MENU)).toEqual([32, 64, 128])
    expect(menuContexts(MENU, 128)).toEqual([8192, 16384])
    expect(menuConcurrency(MENU, 128, 16384)).toEqual([16])
    expect(menuContexts(MENU, 256)).toEqual([])
    expect(menuConcurrency(MENU, 256, 8192)).toEqual([])
  })

  it('snaps a wanted value onto the next rung up', () => {
    expect(
      snapUsageFrom(MENU, { speedTps: 100, contextLength: 10_000, peakConcurrency: 3 }),
    ).toEqual({ speedTps: 128, contextLength: 16384, peakConcurrency: 16 })
  })

  it('falls back to the largest rung offered when the menu stops short', () => {
    expect(
      snapUsageFrom(MENU, { speedTps: 4096, contextLength: 262_144, peakConcurrency: 64 }),
    ).toEqual({ speedTps: 128, contextLength: 16384, peakConcurrency: 16 })
  })

  it('is idempotent — a published rung snaps onto itself', () => {
    const published = { speedTps: 128, contextLength: 16384, peakConcurrency: 16 }
    expect(snapUsageFrom(MENU, published)).toEqual(published)
  })

  it('re-snaps the other dimensions when one moves — the matrix is not three lists', () => {
    expect(
      snapUsageFrom(MENU, { speedTps: 128, contextLength: 8192, peakConcurrency: 4 }),
    ).toEqual({ speedTps: 128, contextLength: 8192, peakConcurrency: 8 })
    expect(
      snapUsageFrom(MENU, { speedTps: 128, contextLength: 16384, peakConcurrency: 8 }),
    ).toEqual({ speedTps: 128, contextLength: 16384, peakConcurrency: 16 })
  })

  it('has nothing to snap when the platform published no rung at all', () => {
    expect(snapUsageFrom({ sellable: false, speeds: [] }, { speedTps: 64, contextLength: 8192, peakConcurrency: 8 })).toBeNull()
  })
})

describe('the reserved menu — the SPEECH arm (ADR-0563)', () => {
  it('reads the arm off the wire shape: `contexts` is the token arm\'s field', () => {
    expect(reservedMenuArm(MENU)).toBe('llm')
    expect(reservedMenuArm(SPEECH_MENU)).toBe('speech')
    expect(reservedMenuArm({ sellable: false, speeds: [] })).toBeNull()
  })

  it('lists the speech rungs — RTF × concurrency, and no context axis', () => {
    expect(menuSpeechSpeeds(SPEECH_MENU)).toEqual([1, 2])
    expect(menuSpeechConcurrency(SPEECH_MENU, 1)).toEqual([1, 2, 4])
    expect(menuSpeechConcurrency(SPEECH_MENU, 2)).toEqual([2, 4])
    expect(menuSpeechConcurrency(SPEECH_MENU, 4)).toEqual([])
    expect(menuSpeeds(SPEECH_MENU)).toEqual([])
    expect(menuContexts(SPEECH_MENU, 1)).toEqual([])
    expect(menuSpeechSpeeds(MENU)).toEqual([])
  })

  it('snaps a speech declaration up the RTF ladder and onto its own concurrency rungs', () => {
    expect(snapUsageFrom(SPEECH_MENU, { speedRtf: 1.5, peakConcurrency: 3 })).toEqual({
      speedRtf: 2,
      peakConcurrency: 4,
    })
    expect(snapUsageFrom(SPEECH_MENU, { speedRtf: 1, peakConcurrency: 2 })).toEqual({
      speedRtf: 1,
      peakConcurrency: 2,
    })
  })

  it('re-seeds a declaration held from the OTHER arm with the menu arm\'s default', () => {
    expect(snapUsageFrom(SPEECH_MENU, { speedTps: 64, contextLength: 8192, peakConcurrency: 8 })).toEqual({
      speedRtf: 1,
      peakConcurrency: 1,
    })
    expect(snapUsageFrom(MENU, { speedRtf: 4, peakConcurrency: 4 })).toEqual({
      speedTps: 32,
      contextLength: 4096,
      peakConcurrency: 2,
    })
  })
})
