import type { ColdStartPhase, ColdStartSourceClass, DeclaredSpec, Deployment } from '@/types/api'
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

export type ReservedExpiryState =
  | { kind: 'expired' }
  | { kind: 'expiring'; daysLeft: number }
  | { kind: 'active'; daysLeft: number }
  | { kind: 'unknown' }

export function reservedExpiryState(
  reservedUntil: string | null | undefined,
  now: number = Date.now(),
): ReservedExpiryState {
  if (!reservedUntil) return { kind: 'unknown' }
  const until = Date.parse(reservedUntil)
  if (Number.isNaN(until)) return { kind: 'unknown' }
  const daysLeft = Math.ceil((until - now) / 86_400_000)
  if (until <= now) return { kind: 'expired' }
  if (daysLeft <= 7) return { kind: 'expiring', daysLeft }
  return { kind: 'active', daysLeft }
}

export function deploymentTermExpired(
  d: Pick<Deployment, 'billingMode' | 'reservedUntil' | 'reservedDuration'>,
  now: number = Date.now(),
): boolean {
  const view = toDeploymentView(d as Deployment)
  return view.kind === 'reserved' && reservedExpiryState(view.reservedUntil, now).kind === 'expired'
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

export type ResolvedColdStartProgress = {
  phase: ColdStartPhase
  bytesDone: number
  bytesTotal: number | null
  percent: number | null
  bytesPerSec: number | null
  sourceClass: ColdStartSourceClass | null
  updatedAt: string | null
}

const COLD_START_PHASES: ReadonlySet<string> = new Set(['provisioning', 'downloading', 'downloading_weights', 'loading_engine'])

const COLD_START_SOURCE_CLASSES: ReadonlySet<string> = new Set(['local_cache', 'internal_fast', 'network'])

export function resolveColdStartProgress(d: Pick<Deployment, 'coldStartProgress' | 'state'>): ResolvedColdStartProgress | null {
  if (!COLD_START_ESTIMATE_STATES.has(d.state)) return null
  const p = d.coldStartProgress
  if (!p || !COLD_START_PHASES.has(p.phase)) return null
  if (!Number.isFinite(p.bytesDone) || p.bytesDone < 0) return null
  const bytesTotal = typeof p.bytesTotal === 'number' && Number.isFinite(p.bytesTotal) && p.bytesTotal > 0 ? p.bytesTotal : null
  const bytesPerSec = typeof p.bytesPerSec === 'number' && Number.isFinite(p.bytesPerSec) && p.bytesPerSec > 0 ? p.bytesPerSec : null
  const downloaded = Math.round(p.bytesDone)
  const bytesDone = bytesTotal !== null ? Math.min(downloaded, bytesTotal) : downloaded
  return {
    phase: p.phase,
    bytesDone,
    bytesTotal,
    percent: bytesTotal !== null ? Math.min(100, Math.round((bytesDone / bytesTotal) * 100)) : null,
    bytesPerSec,
    sourceClass: p.sourceClass !== null && COLD_START_SOURCE_CLASSES.has(p.sourceClass) ? p.sourceClass : null,
    updatedAt: typeof p.updatedAt === 'string' && p.updatedAt !== '' ? p.updatedAt : null,
  }
}

export type ColdStartDisplay =
  | { kind: 'progress'; progress: ResolvedColdStartProgress }
  | { kind: 'estimate'; wait: ColdStartWait }

export function resolveColdStartDisplay(d: Deployment): ColdStartDisplay | null {
  const progress = resolveColdStartProgress(d)
  if (progress) return { kind: 'progress', progress }
  const wait = resolveColdStartWait(d)
  return wait ? { kind: 'estimate', wait } : null
}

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
