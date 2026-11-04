// What a deployment row IS — the one classification the console renders from.
//
// The wire carries TWO products on one row shape (ADR-0041/ADR-0052): a prepaid
// reserved endpoint (a purchase promise with a window) and a metered/internal
// row (no promise, no window). The optional fields that tell them apart used to
// be read with casts in every surface, so the list, the glance and the detail
// could each decide differently. `toDeploymentView` decides once.
//
// Precedence: `billingMode` wins. A row that names `metered` or `internal` is
// that, even if a stray reserved field rides along; a row without a billingMode
// is a package when it carries a reserved window (a row bought before ADR-0052
// froze the mode) and metered otherwise (the pre-Track-B wire default the list
// has always labelled 按量).
//
// A package is `prepaid` only when the wire says so. A legacy row that carries
// only a window is still reserved, but it is NOT prepaid: it predates the
// promise contract and its renewal surface, so the detail page keeps treating
// it that way.
import type { DeclaredSpec, Deployment } from '@/types/api'
import type { ReservedDuration } from './resources/reservedEndpoints'
import { readDeclaredSpec } from './declaredSpec'
import { COLD_START_ESTIMATE_STATES } from './states'

export type DeploymentView =
  | {
      kind: 'reserved'
      /** The declared purchase promise; null on a row bought before #47. */
      promise: DeclaredSpec | null
      /** `billingMode === 'prepaid'` — the Track B purchase (renewable). */
      prepaid: boolean
      /** A reserved row with no promise — the 历史包 badge. */
      legacy: boolean
      reservedUntil: string | null
      reservedDuration: ReservedDuration | null
    }
  | { kind: 'metered' }
  | { kind: 'internal' }

export function toDeploymentView(d: Deployment): DeploymentView {
  if (d.billingMode === 'internal') return { kind: 'internal' }
  if (d.billingMode === 'metered') return { kind: 'metered' }

  const reservedUntil = typeof d.reservedUntil === 'string' ? d.reservedUntil : null
  const reservedDuration = d.reservedDuration ?? null
  const isPackage = d.billingMode === 'prepaid' || reservedUntil !== null || reservedDuration !== null
  if (!isPackage) return { kind: 'metered' }

  const promise = readDeclaredSpec(d)
  return {
    kind: 'reserved',
    promise,
    prepaid: d.billingMode === 'prepaid',
    legacy: promise === null,
    reservedUntil,
    reservedDuration,
  }
}

// gh #278 — the measured cold-start wait the read publishes while a deployment
// warms. The wire ships TWO different shapes and the console must not blur them:
// at/above the analytics sample floor the slice has a P90 and a point ETA
// (`estimatedReadyAt`); below it there is only an observed min–max interval and
// NO percentile and NO ETA — so the interval branch renders as an interval and
// the UI never invents a "ready by" time it was not given. Card type/count are
// never on this payload: the wait is the slice's measured window, not the machine.
export type ColdStartWait =
  | {
      kind: 'percentile'
      /** Slice P90 in whole seconds (never below 1). */
      p90Seconds: number
      /** The backend's own `updatedAt + p90Ms`; null once the warming has
       *  outlived the measured window. Never recomputed here. */
      readyAt: string | null
      /** Cold starts measured in the slice. */
      samples: number
    }
  | {
      kind: 'interval'
      minSeconds: number
      maxSeconds: number
      samples: number
    }

const msToSeconds = (ms: number): number => Math.max(1, Math.round(ms / 1000))

export function resolveColdStartWait(d: Deployment): ColdStartWait | null {
  if (!COLD_START_ESTIMATE_STATES.has(d.state)) return null
  const e = d.coldStartEstimate
  if (!e) return null
  if (e.p90Ms != null) {
    return { kind: 'percentile', p90Seconds: msToSeconds(e.p90Ms), readyAt: e.estimatedReadyAt ?? null, samples: e.samples }
  }
  if (e.observedMinMs != null && e.observedMaxMs != null) {
    return { kind: 'interval', minSeconds: msToSeconds(e.observedMinMs), maxSeconds: msToSeconds(e.observedMaxMs), samples: e.samples }
  }
  return null
}
