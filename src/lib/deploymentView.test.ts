import { describe, expect, it } from 'vitest'
import { deploymentTermExpired, reservedExpiryState, resolveColdStartDisplay, resolveColdStartProgress, resolveColdStartWait, toDeploymentView } from './deploymentView'
import type { ColdStartPhase, ColdStartProgress, ColdStartSourceClass, DeclaredSpec, Deployment } from '@/types/api'

const SPEC: DeclaredSpec = { speedTps: 128, contextLength: 8192, peakConcurrency: 8 }

const BASE: Deployment = {
  id: 'dep_1',
  orgId: 'org_1',
  modelId: 'mdl_1',
  versionId: 'ver_1',
  name: 'dep',
  state: 'ready',
  coldStartEstimate: null,
  startupClass: null,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
}

describe('toDeploymentView', () => {
  it('reads a prepaid purchase promise and its window', () => {
    const view = toDeploymentView({
      ...BASE,
      billingMode: 'prepaid',
      declaredSpec: SPEC,
      reservedDuration: 'month',
      reservedUntil: '2026-12-01T00:00:00Z',
    })
    expect(view).toEqual({
      kind: 'reserved',
      promise: SPEC,
      prepaid: true,
      legacy: false,
      reservedUntil: '2026-12-01T00:00:00Z',
      reservedDuration: 'month',
    })
  })

  it('marks a package with no promise as legacy instead of inventing one', () => {
    const view = toDeploymentView({
      ...BASE,
      billingMode: 'prepaid',
      declaredSpec: null,
      reservedDuration: 'month',
      reservedUntil: '2026-12-01T00:00:00Z',
    })
    expect(view).toMatchObject({ kind: 'reserved', prepaid: true, legacy: true, promise: null })
  })

  it('classifies metered and internal rows without a promise', () => {
    expect(toDeploymentView({ ...BASE, billingMode: 'metered' })).toEqual({ kind: 'metered' })
    expect(toDeploymentView({ ...BASE, billingMode: 'internal' })).toEqual({ kind: 'internal' })
  })

  it('treats a reserved window without a billingMode as a legacy package', () => {
    const view = toDeploymentView({ ...BASE, reservedUntil: '2026-12-01T00:00:00Z' })
    expect(view).toMatchObject({ kind: 'reserved', prepaid: false, legacy: true, promise: null })
  })

  it('falls back to metered when the wire names neither a mode nor a window', () => {
    expect(toDeploymentView(BASE)).toEqual({ kind: 'metered' })
  })

  it('lets billingMode win over a stray reserved field', () => {
    const view = toDeploymentView({
      ...BASE,
      billingMode: 'metered',
      declaredSpec: SPEC,
      reservedUntil: '2026-12-01T00:00:00Z',
    })
    expect(view).toEqual({ kind: 'metered' })
  })
})

describe('reservedExpiryState', () => {
  const now = Date.parse('2026-06-15T00:00:00Z')

  it('is unknown without a parsable reservedUntil', () => {
    expect(reservedExpiryState(null, now).kind).toBe('unknown')
    expect(reservedExpiryState('not-a-date', now).kind).toBe('unknown')
    expect(reservedExpiryState(undefined, now).kind).toBe('unknown')
  })

  it('is expired once the reserved-until instant passes', () => {
    expect(reservedExpiryState('2026-06-14T23:59:59Z', now).kind).toBe('expired')
    expect(reservedExpiryState('2026-06-15T00:00:00Z', now).kind).toBe('expired')
  })

  it('is expiring within the final week, with day counts', () => {
    expect(reservedExpiryState('2026-06-16T00:00:00Z', now)).toEqual({ kind: 'expiring', daysLeft: 1 })
    expect(reservedExpiryState('2026-06-22T00:00:00Z', now)).toEqual({ kind: 'expiring', daysLeft: 7 })
  })

  it('stays active beyond a week out', () => {
    expect(reservedExpiryState('2026-06-23T00:00:00Z', now)).toEqual({ kind: 'active', daysLeft: 8 })
  })
})

describe('deploymentTermExpired', () => {
  const now = Date.parse('2026-06-15T00:00:00Z')

  it('is true only for a reserved deployment past its reserved-until', () => {
    expect(deploymentTermExpired({ billingMode: 'prepaid', reservedUntil: '2026-06-14T00:00:00Z', reservedDuration: 'day' }, now)).toBe(true)
    expect(deploymentTermExpired({ billingMode: 'prepaid', reservedUntil: '2026-06-20T00:00:00Z', reservedDuration: 'week' }, now)).toBe(false)
    expect(deploymentTermExpired({ billingMode: 'prepaid', reservedUntil: null, reservedDuration: null }, now)).toBe(false)
  })

  it('never expires metered deployments', () => {
    expect(deploymentTermExpired({ billingMode: 'metered', reservedUntil: '2026-06-14T00:00:00Z', reservedDuration: null }, now)).toBe(false)
    expect(deploymentTermExpired({ billingMode: 'internal', reservedUntil: '2026-06-14T00:00:00Z', reservedDuration: null }, now)).toBe(false)
  })
})

describe('resolveColdStartWait', () => {
  const DERIVED = { samples: 42, p90Ms: 45000, observedMinMs: 12000, observedMaxMs: 60000, estimatedReadyAt: '2026-11-01T00:01:00Z', provenance: 'derived' as const }
  const MEASURED = { samples: 6, p90Ms: null, observedMinMs: 12400, observedMaxMs: 58900, estimatedReadyAt: null, provenance: 'measured' as const }

  it('resolves the P90 branch with the backend ETA passed through', () => {
    expect(resolveColdStartWait({ ...BASE, state: 'cold_starting', coldStartEstimate: DERIVED })).toEqual({
      kind: 'percentile',
      p90Seconds: 45,
      readyAt: '2026-11-01T00:01:00Z',
      samples: 42,
    })
  })

  it('keeps the percentile branch but drops the ETA once the window is outlived', () => {
    const wait = resolveColdStartWait({ ...BASE, state: 'loading', coldStartEstimate: { ...DERIVED, estimatedReadyAt: null } })
    expect(wait).toMatchObject({ kind: 'percentile', readyAt: null })
  })

  it('resolves the measured branch as an interval with no invented ready time', () => {
    expect(resolveColdStartWait({ ...BASE, state: 'provisioning', coldStartEstimate: MEASURED })).toEqual({
      kind: 'interval',
      minSeconds: 12,
      maxSeconds: 59,
      samples: 6,
    })
  })

  it('rounds a sub-second measurement up to a whole second, never zero', () => {
    const wait = resolveColdStartWait({ ...BASE, state: 'creating', coldStartEstimate: { ...MEASURED, observedMinMs: 300, observedMaxMs: 900 } })
    expect(wait).toEqual({ kind: 'interval', minSeconds: 1, maxSeconds: 1, samples: 6 })
  })

  it('resolves nothing when the estimate is absent', () => {
    expect(resolveColdStartWait({ ...BASE, state: 'cold_starting', coldStartEstimate: null })).toBeNull()
  })

  it('resolves nothing when a warming row has a percentile-less, interval-less estimate', () => {
    const empty = { samples: 0, p90Ms: null, observedMinMs: null, observedMaxMs: null, estimatedReadyAt: null, provenance: 'measured' as const }
    expect(resolveColdStartWait({ ...BASE, state: 'loading', coldStartEstimate: empty })).toBeNull()
  })

  it('resolves nothing on a ready row even if a stale estimate rides along', () => {
    expect(resolveColdStartWait({ ...BASE, state: 'ready', coldStartEstimate: DERIVED })).toBeNull()
  })
})

describe('resolveColdStartProgress', () => {
  const progress = (overrides: Partial<ColdStartProgress> = {}): ColdStartProgress => ({
    phase: 'downloading_weights',
    bytesDone: 536_870_912,
    bytesTotal: 2_147_483_648,
    bytesPerSec: 12_582_912,
    sourceClass: 'network',
    updatedAt: '2026-11-01T00:00:30Z',
    ...overrides,
  })
  const warming = (p: ColdStartProgress | null | undefined) => ({ ...BASE, state: 'loading' as const, coldStartProgress: p })

  it.each(['provisioning', 'downloading', 'downloading_weights', 'loading_engine'] satisfies ColdStartPhase[])(
    'passes through the %s phase',
    (phase) => {
      expect(resolveColdStartProgress(warming(progress({ phase }))))?.toMatchObject({ phase })
    },
  )

  it('computes a percent only from a numeric total and clamps overshoot', () => {
    expect(resolveColdStartProgress(warming(progress()))).toMatchObject({ percent: 25, bytesTotal: 2_147_483_648 })
    expect(resolveColdStartProgress(warming(progress({ bytesDone: 3_000_000_000 })))).toMatchObject({ percent: 100, bytesDone: 2_147_483_648, bytesTotal: 2_147_483_648 })
  })

  it('drops a zero or non-finite rate instead of rendering a fake 0 B/s', () => {
    for (const bytesPerSec of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(resolveColdStartProgress(warming(progress({ bytesPerSec }))))?.toMatchObject({ bytesPerSec: null })
    }
    expect(resolveColdStartProgress(warming(progress({ bytesPerSec: 1 })))).toMatchObject({ bytesPerSec: 1 })
  })

  it('drops a non-finite total and rejects a non-finite byte count', () => {
    for (const bytesTotal of [Number.NaN, Number.POSITIVE_INFINITY, -1]) {
      expect(resolveColdStartProgress(warming(progress({ bytesTotal })))).toMatchObject({ bytesTotal: null, percent: null })
    }
    expect(resolveColdStartProgress(warming(progress({ bytesDone: Number.NaN })))).toBeNull()
    expect(resolveColdStartProgress(warming(progress({ bytesDone: Number.POSITIVE_INFINITY })))).toBeNull()
  })

  it('falls an unknown source class back to null while keeping the progress', () => {
    const unknown = { ...progress(), sourceClass: 'carrier_pigeon' } as unknown as ColdStartProgress
    expect(resolveColdStartProgress(warming(unknown))).toMatchObject({ sourceClass: null, percent: 25 })
  })

  it('never invents a denominator or a rate from nulls', () => {
    const resolved = resolveColdStartProgress(warming(progress({ bytesTotal: null, bytesPerSec: null })))
    expect(resolved).toMatchObject({ bytesTotal: null, percent: null, bytesPerSec: null, bytesDone: 536_870_912 })
    expect(resolveColdStartProgress(warming(progress({ bytesTotal: 0 })))?.percent).toBeNull()
  })

  it.each(['local_cache', 'internal_fast', 'network'] satisfies ColdStartSourceClass[])(
    'passes through the %s source class',
    (sourceClass) => {
      expect(resolveColdStartProgress(warming(progress({ sourceClass }))))?.toMatchObject({ sourceClass })
    },
  )

  it('keeps a null source class null', () => {
    expect(resolveColdStartProgress(warming(progress({ sourceClass: null }))))?.toMatchObject({ sourceClass: null })
  })

  it('resolves nothing when the field is missing (old backend) or null (not warming)', () => {
    expect(resolveColdStartProgress({ ...BASE, state: 'loading' })).toBeNull()
    expect(resolveColdStartProgress(warming(null))).toBeNull()
    expect(resolveColdStartProgress(warming(undefined))).toBeNull()
  })

  it('resolves nothing outside a warming state even if stale progress rides along', () => {
    expect(resolveColdStartProgress({ ...BASE, state: 'ready', coldStartProgress: progress() })).toBeNull()
  })

  it('rejects an unknown phase or a negative byte count instead of rendering garbage', () => {
    const badPhase = { ...progress(), phase: 'teleporting' } as unknown as ColdStartProgress
    expect(resolveColdStartProgress(warming(badPhase))).toBeNull()
    expect(resolveColdStartProgress(warming(progress({ bytesDone: -1 })))).toBeNull()
    expect(resolveColdStartProgress(warming(progress({ bytesPerSec: -5 }))))?.toMatchObject({ bytesPerSec: null })
  })
})

describe('resolveColdStartDisplay', () => {
  const DERIVED = { samples: 42, p90Ms: 45000, observedMinMs: 12000, observedMaxMs: 60000, estimatedReadyAt: '2026-11-01T00:01:00Z', provenance: 'derived' as const }
  const PROGRESS: ColdStartProgress = {
    phase: 'downloading',
    bytesDone: 100,
    bytesTotal: 400,
    bytesPerSec: 50,
    sourceClass: 'local_cache',
    updatedAt: '2026-11-01T00:00:30Z',
  }

  it('prefers live progress over the historical estimate while warming', () => {
    const display = resolveColdStartDisplay({ ...BASE, state: 'loading', coldStartEstimate: DERIVED, coldStartProgress: PROGRESS })
    expect(display?.kind).toBe('progress')
  })

  it.each([undefined, null])('falls back to the estimate when coldStartProgress is %s', (value) => {
    const display = resolveColdStartDisplay({ ...BASE, state: 'loading', coldStartEstimate: DERIVED, coldStartProgress: value })
    expect(display).toEqual({ kind: 'estimate', wait: { kind: 'percentile', p90Seconds: 45, readyAt: '2026-11-01T00:01:00Z', samples: 42 } })
  })

  it('resolves nothing when neither progress nor estimate is present', () => {
    expect(resolveColdStartDisplay({ ...BASE, state: 'loading', coldStartEstimate: null, coldStartProgress: null })).toBeNull()
    expect(resolveColdStartDisplay({ ...BASE, state: 'ready', coldStartEstimate: DERIVED, coldStartProgress: PROGRESS })).toBeNull()
  })
})
