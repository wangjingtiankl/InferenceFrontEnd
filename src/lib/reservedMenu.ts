// The RESERVED menu (ADR-0052 §#51) — the platform's answer to "what can you
// actually promise for this model version?".
//
// The menu is a 3-D MATRIX, not three independent lists: the concurrency a
// version can carry depends on the speed and on the context, because the
// arrangement that carries a higher speed may not carry the concurrency. A
// flat list of concurrencies would offer a (speed, concurrency) pair the
// quote refuses at that speed — the exact hole this face exists to close.
//
// Everything here is PURE: no fetch, no state. The console draws its three
// selects from the menu and snaps the buyer's choice onto the rungs the
// platform published, so a rung the console offers is a rung the quote can
// price.
import type { ReservedMenu } from '@/lib/resources/reservedEndpoints'

/** The three usage numbers a buyer declares — the whole input surface. */
export type ReservedUsage = {
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

/**
 * The rung the platform sells for a wanted value: the SMALLEST offered rung
 * at or above it (the platform sells the next rung up — a declared 100 tok/s
 * is sold as the 128 rung), or the LARGEST offered rung below it when the
 * menu stops short of what was wanted. Null when nothing is offered.
 */
function nearestRung(options: readonly number[], wanted: number): number | null {
  if (options.length === 0) return null
  let above: number | null = null
  let below: number | null = null
  for (const option of options) {
    if (option >= wanted) {
      if (above === null || option < above) above = option
    } else if (below === null || option > below) {
      below = option
    }
  }
  return above ?? below
}

/** The speed rungs the menu publishes, ascending. */
export function menuSpeeds(menu: ReservedMenu): number[] {
  return menu.speeds.map((speed) => speed.speedTps).sort((a, b) => a - b)
}

/** The context rungs published for one speed, ascending. */
export function menuContexts(menu: ReservedMenu, speedTps: number): number[] {
  const speed = menu.speeds.find((s) => s.speedTps === speedTps)
  if (!speed) return []
  return speed.contexts.map((context) => context.contextLength).sort((a, b) => a - b)
}

/** The concurrency rungs published for one (speed, context) pair. */
export function menuConcurrency(menu: ReservedMenu, speedTps: number, contextLength: number): number[] {
  const speed = menu.speeds.find((s) => s.speedTps === speedTps)
  const context = speed?.contexts.find((c) => c.contextLength === contextLength)
  if (!context) return []
  return [...context.peakConcurrency].sort((a, b) => a - b)
}

/**
 * Snap a usage triple onto the menu's rungs. `change` is the dimension the
 * buyer just moved (the others keep their value); the snap is the SAME rule
 * on every dimension, so the result is always a triple the menu publishes.
 * Null when the menu publishes nothing at all for this version.
 */
export function snapUsageFrom(
  menu: ReservedMenu,
  usage: ReservedUsage,
  change: Partial<ReservedUsage> = {},
): ReservedUsage | null {
  const wanted: ReservedUsage = { ...usage, ...change }
  const speedTps = nearestRung(menuSpeeds(menu), wanted.speedTps)
  if (speedTps === null) return null
  const contextLength = nearestRung(menuContexts(menu, speedTps), wanted.contextLength)
  if (contextLength === null) return null
  const peakConcurrency = nearestRung(menuConcurrency(menu, speedTps, contextLength), wanted.peakConcurrency)
  if (peakConcurrency === null) return null
  return { speedTps, contextLength, peakConcurrency }
}
