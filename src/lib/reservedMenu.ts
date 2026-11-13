// The RESERVED menu (ADR-0052 §#51) — the platform's answer to "what can you
// actually promise for this model version?".
//
// The menu is a MATRIX, not three independent lists: the concurrency a
// version can carry depends on the speed and on the context, because the
// arrangement that carries a higher speed may not carry the concurrency. A
// flat list of concurrencies would offer a (speed, concurrency) pair the
// quote refuses at that speed — the exact hole this face exists to close.
//
// TWO ARMS live behind the same menu route (ADR-0084): a token version
// publishes (speed, context, concurrency), a speech version (RTF,
// concurrency) with no context axis. The wire carries no arm flag — the
// presence of `contexts` on a speed rung IS the discriminant (plan Appendix
// A.1), and `reservedMenuArm` reads it there. An EMPTY menu publishes no rung
// at all, so it names no arm; there is nothing to snap either way.
//
// Everything here is PURE: no fetch, no state. The console draws its selects
// from the menu and snaps the buyer's choice onto the rungs the platform
// published, so a rung the console offers is a rung the quote can price.
import type { ReservedMenu } from '@/lib/resources/reservedEndpoints'

/** The token arm's usage numbers — the three-number declaration. */
export type ReservedLlmUsage = {
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

/** The speech arm's usage numbers (ADR-0084) — no context axis. */
export type ReservedSpeechUsage = {
  speedRtf: number
  peakConcurrency: number
}

/** A buyer's declaration, arm-shaped: `speedRtf` versus `speedTps` is the
 *  discriminant, exactly as on the wire. */
export type ReservedUsage = ReservedLlmUsage | ReservedSpeechUsage

export function isSpeechUsage(usage: ReservedUsage): usage is ReservedSpeechUsage {
  return 'speedRtf' in usage
}

/** The console's opening declaration before the menu arrives — the platform
 *  snaps it onto its own rungs. */
export const RESERVED_LLM_USAGE_DEFAULT: ReservedLlmUsage = { speedTps: 64, contextLength: 8192, peakConcurrency: 8 }
export const RESERVED_SPEECH_USAGE_DEFAULT: ReservedSpeechUsage = { speedRtf: 1, peakConcurrency: 1 }

export type ReservedMenuArm = 'llm' | 'speech'

/** The menu's arm, read off the wire's own shape (plan Appendix A.1): a token
 *  rung carries `contexts`, a speech rung carries only `peakConcurrency`.
 *  Null for an EMPTY menu — it publishes no rung, so it names no arm. */
export function reservedMenuArm(menu: ReservedMenu): ReservedMenuArm | null {
  const first = menu.speeds[0]
  if (!first) return null
  return 'contexts' in first ? 'llm' : 'speech'
}

/**
 * The rung the platform sells for a wanted value: the SMALLEST offered rung
 * at or above it (the platform sells the next rung up — a declared 100 tok/s
 * is sold as the 128 rung), or the LARGEST offered rung below it when the
 * menu stops short of what was wanted. Null when nothing is offered.
 * `options` must be ascending — every caller passes a sorted rung list.
 */
function nearestRung(options: readonly number[], wanted: number): number | null {
  const above = options.find((option) => option >= wanted)
  if (above !== undefined) return above
  return options[options.length - 1] ?? null
}

/** The token speed rungs the menu publishes, ascending. */
export function menuSpeeds(menu: ReservedMenu): number[] {
  return menu.speeds
    .flatMap((speed) => ('speedTps' in speed ? [speed.speedTps] : []))
    .sort((a, b) => a - b)
}

/** The speech RTF rungs the menu publishes, ascending. */
export function menuSpeechSpeeds(menu: ReservedMenu): number[] {
  return menu.speeds
    .flatMap((speed) => ('speedRtf' in speed ? [speed.speedRtf] : []))
    .sort((a, b) => a - b)
}

/** The context rungs published for one token speed, ascending. */
export function menuContexts(menu: ReservedMenu, speedTps: number): number[] {
  const speed = menu.speeds.find((s) => 'speedTps' in s && s.speedTps === speedTps)
  if (!speed || !('speedTps' in speed)) return []
  return speed.contexts.map((context) => context.contextLength).sort((a, b) => a - b)
}

/** The concurrency rungs published for one (token speed, context) pair. */
export function menuConcurrency(menu: ReservedMenu, speedTps: number, contextLength: number): number[] {
  const speed = menu.speeds.find((s) => 'speedTps' in s && s.speedTps === speedTps)
  if (!speed || !('speedTps' in speed)) return []
  const context = speed.contexts.find((c) => c.contextLength === contextLength)
  if (!context) return []
  return [...context.peakConcurrency].sort((a, b) => a - b)
}

/** The concurrency rungs published for one speech RTF, ascending. */
export function menuSpeechConcurrency(menu: ReservedMenu, speedRtf: number): number[] {
  const speed = menu.speeds.find((s) => 'speedRtf' in s && s.speedRtf === speedRtf)
  if (!speed || !('speedRtf' in speed)) return []
  return [...speed.peakConcurrency].sort((a, b) => a - b)
}

function snapLlmUsage(menu: ReservedMenu, usage: ReservedUsage): ReservedLlmUsage | null {
  const wanted = isSpeechUsage(usage) ? RESERVED_LLM_USAGE_DEFAULT : usage
  const speedTps = nearestRung(menuSpeeds(menu), wanted.speedTps)
  if (speedTps === null) return null
  const contextLength = nearestRung(menuContexts(menu, speedTps), wanted.contextLength)
  if (contextLength === null) return null
  const peakConcurrency = nearestRung(menuConcurrency(menu, speedTps, contextLength), wanted.peakConcurrency)
  if (peakConcurrency === null) return null
  return { speedTps, contextLength, peakConcurrency }
}

function snapSpeechUsage(menu: ReservedMenu, usage: ReservedUsage): ReservedSpeechUsage | null {
  const wanted = isSpeechUsage(usage) ? usage : RESERVED_SPEECH_USAGE_DEFAULT
  const speedRtf = nearestRung(menuSpeechSpeeds(menu), wanted.speedRtf)
  if (speedRtf === null) return null
  const peakConcurrency = nearestRung(menuSpeechConcurrency(menu, speedRtf), wanted.peakConcurrency)
  if (peakConcurrency === null) return null
  return { speedRtf, peakConcurrency }
}

/**
 * Snap a usage declaration onto the menu's rungs. The snap is the SAME rule
 * on every dimension of the menu's arm, so the result is always a
 * declaration the menu publishes. A usage of the OTHER arm (the console's
 * opening default, or a declaration kept across a version switch) snaps from
 * that arm's default instead — an LLM triple cannot describe a speech
 * endpoint. Null when the menu publishes nothing at all for this version.
 */
export function snapUsageFrom(menu: ReservedMenu, usage: ReservedUsage): ReservedUsage | null {
  switch (reservedMenuArm(menu)) {
    case 'llm':
      return snapLlmUsage(menu, usage)
    case 'speech':
      return snapSpeechUsage(menu, usage)
    default:
      return null
  }
}
