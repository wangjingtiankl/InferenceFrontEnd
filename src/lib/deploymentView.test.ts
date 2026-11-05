// ADR-0041 / ADR-0052 — one classification for the two products sharing the
// deployment row shape. The list, the glance and the detail all read this, so
// the precedence (`billingMode` wins; a window without a mode is a legacy
// package) is pinned here instead of being re-derived per surface.
import { describe, expect, it } from 'vitest'
import { resolveColdStartWait, toDeploymentView } from './deploymentView'
import type { DeclaredSpec, Deployment } from '@/types/api'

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

// gh #278 — the warming wait. Two wire shapes and the UI must not blur them:
// the P90 branch carries a point ETA, the measured branch carries only an
// interval and never a "ready by" time. Off the warming states (or with no
// measurement) nothing resolves, so nothing renders.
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
