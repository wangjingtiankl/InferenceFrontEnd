// ADR-0041 / ADR-0052 — one classification for the two products sharing the
// deployment row shape. The list, the glance and the detail all read this, so
// the precedence (`billingMode` wins; a window without a mode is a legacy
// package) is pinned here instead of being re-derived per surface.
import { describe, expect, it } from 'vitest'
import { toDeploymentView } from './deploymentView'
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
