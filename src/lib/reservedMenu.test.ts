// The RESERVED menu's snap rule (ADR-0052 §#51) — the console's declaration
// is drawn from the platform's published rungs, and the snap is the same rule
// the quote's ladder applies: the platform sells the NEXT rung up.
//
// The invariant that matters: a rung the console offers is a rung the quote
// can price. A snap that returned a value the menu does not publish would
// put "the menu said yes, the quote said 暂不可售" back on the table.
import { describe, expect, it } from 'vitest'
import {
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

/** A speech menu (ADR-0084): RTF rungs and the concurrency each reaches —
 *  no `contexts` anywhere, which IS the arm discriminant. */
const SPEECH_MENU: ReservedMenu = {
  sellable: true,
  speeds: [
    { speedRtf: 1, peakConcurrency: [1, 2, 4] },
    { speedRtf: 2, peakConcurrency: [2, 4] },
  ],
}

describe('the reserved menu — the console only offers published rungs', () => {
  it('lists the rungs of the matrix, per speed and per context', () => {
    expect(menuSpeeds(MENU)).toEqual([32, 64, 128])
    expect(menuContexts(MENU, 128)).toEqual([8192, 16384])
    expect(menuConcurrency(MENU, 128, 16384)).toEqual([16])
    // A speed the menu does not publish has no contexts of its own.
    expect(menuContexts(MENU, 256)).toEqual([])
    expect(menuConcurrency(MENU, 256, 8192)).toEqual([])
  })

  it('snaps a wanted value onto the next rung up', () => {
    // 100 tok/s is sold as the 128 rung; 10 000 tokens of context as the
    // 16 384 rung — and that pair carries 16 streams, not 4.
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
    // 64 tok/s carries 8192 ctx with 4 or 8 streams; 128 tok/s carries the
    // same context with 8 or 16 only. Moving the speed therefore moves the
    // concurrency with it — a flat list would have offered 4 there.
    expect(
      snapUsageFrom(MENU, { speedTps: 128, contextLength: 8192, peakConcurrency: 4 }),
    ).toEqual({ speedTps: 128, contextLength: 8192, peakConcurrency: 8 })
    // And the context follows: 16384 ctx at 128 tok/s carries 16 streams.
    expect(
      snapUsageFrom(MENU, { speedTps: 128, contextLength: 16384, peakConcurrency: 8 }),
    ).toEqual({ speedTps: 128, contextLength: 16384, peakConcurrency: 16 })
  })

  it('has nothing to snap when the platform published no rung at all', () => {
    expect(snapUsageFrom({ sellable: false, speeds: [] }, { speedTps: 64, contextLength: 8192, peakConcurrency: 8 })).toBeNull()
  })
})

describe('the reserved menu — the SPEECH arm (ADR-0084)', () => {
  it('reads the arm off the wire shape: `contexts` is the token arm\'s field', () => {
    expect(reservedMenuArm(MENU)).toBe('llm')
    expect(reservedMenuArm(SPEECH_MENU)).toBe('speech')
    // An EMPTY menu publishes no rung, so it names no arm.
    expect(reservedMenuArm({ sellable: false, speeds: [] })).toBeNull()
  })

  it('lists the speech rungs — RTF × concurrency, and no context axis', () => {
    expect(menuSpeechSpeeds(SPEECH_MENU)).toEqual([1, 2])
    expect(menuSpeechConcurrency(SPEECH_MENU, 1)).toEqual([1, 2, 4])
    expect(menuSpeechConcurrency(SPEECH_MENU, 2)).toEqual([2, 4])
    // An RTF the menu does not publish has no concurrency of its own.
    expect(menuSpeechConcurrency(SPEECH_MENU, 4)).toEqual([])
    // The token readers never see a speech rung (and the reverse).
    expect(menuSpeeds(SPEECH_MENU)).toEqual([])
    expect(menuContexts(SPEECH_MENU, 1)).toEqual([])
    expect(menuSpeechSpeeds(MENU)).toEqual([])
  })

  it('snaps a speech declaration up the RTF ladder and onto its own concurrency rungs', () => {
    // 1.5× is sold as the 2× rung; 3 streams as the 4 rung AT THAT RTF (the
    // 2× row does not reach 1, so the matrix is still not two lists).
    expect(snapUsageFrom(SPEECH_MENU, { speedRtf: 1.5, peakConcurrency: 3 })).toEqual({
      speedRtf: 2,
      peakConcurrency: 4,
    })
    // Idempotent on a published rung.
    expect(snapUsageFrom(SPEECH_MENU, { speedRtf: 1, peakConcurrency: 2 })).toEqual({
      speedRtf: 1,
      peakConcurrency: 2,
    })
  })

  it('re-seeds a declaration held from the OTHER arm with the menu arm\'s default', () => {
    // The console's opening state is a token triple; a speech menu never
    // snaps it as if it were a speech declaration (nor the reverse).
    expect(snapUsageFrom(SPEECH_MENU, { speedTps: 64, contextLength: 8192, peakConcurrency: 8 })).toEqual({
      speedRtf: 1,
      peakConcurrency: 1,
    })
    expect(snapUsageFrom(MENU, { speedRtf: 4, peakConcurrency: 4 })).toEqual({
      speedTps: 64,
      contextLength: 8192,
      peakConcurrency: 8,
    })
  })
})
