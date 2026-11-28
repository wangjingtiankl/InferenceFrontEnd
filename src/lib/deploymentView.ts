import type { DeclaredSpec, Deployment } from '@/types/api'
import type { ReservedDuration } from './resources/reservedEndpoints'
import { readDeclaredSpec } from './declaredSpec'
import { COLD_START_ESTIMATE_STATES } from './states'

export type DeploymentView =
  | {
      kind: 'reserved'
      promise: DeclaredSpec | null
      prepaid: boolean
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

export type ColdStartWait =
  | {
      kind: 'percentile'
      p90Seconds: number
      readyAt: string | null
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
