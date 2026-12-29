import { describe, it, expect } from 'vitest'
import {
  ROUTE_MANIFEST,
  NAV_ITEMS,
  PRIMARY_NAV,
  NAV_GROUPS,
  MOBILE_PRIMARY,
  MOBILE_OVERFLOW,
} from '@/lib/nav'

const tos = (items: readonly { to: string }[]) => items.map((i) => i.to)

const SIX_PRIMARY = ['/dashboard', '/projects', '/models', '/datasets', '/deployments', '/billing']

describe('route manifest invariants', () => {
  it('every visible route is reachable from mobile chrome (primary ∪ overflow = NAV_ITEMS)', () => {
    const mobile = new Set([...tos(MOBILE_PRIMARY), ...tos(MOBILE_OVERFLOW)])
    expect(new Set(tos(NAV_ITEMS))).toEqual(mobile)
  })

  it('mobile primary and overflow are disjoint', () => {
    const overflow = new Set(tos(MOBILE_OVERFLOW))
    expect(tos(MOBILE_PRIMARY).filter((to) => overflow.has(to))).toEqual([])
  })

  it('no mobile entry references a hidden or unknown route', () => {
    const visible = new Set(tos(NAV_ITEMS))
    expect([...tos(MOBILE_PRIMARY), ...tos(MOBILE_OVERFLOW)].every((to) => visible.has(to))).toBe(true)
  })

  it('exactly six primary entries lead the manifest in workbench order', () => {
    expect(tos(PRIMARY_NAV)).toEqual(SIX_PRIMARY)
    expect(tos(ROUTE_MANIFEST).slice(0, 6)).toEqual(SIX_PRIMARY)
    expect(tos(MOBILE_PRIMARY)).toEqual(SIX_PRIMARY)
  })

  it('NAV_GROUPS cover every non-primary visible entry exactly once, in manifest order', () => {
    const grouped = NAV_GROUPS.flatMap((g) => tos(g.items))
    const expected = tos(NAV_ITEMS).filter((to) => !SIX_PRIMARY.includes(to))
    expect(grouped).toEqual(expected)
  })

  it('every nav group renders at least one item (no empty headings)', () => {
    for (const g of NAV_GROUPS) expect(g.items.length, g.headingKey).toBeGreaterThan(0)
  })

  it('workflow group holds the training and eval sub-navigation in lifecycle order', () => {
    const workflow = NAV_GROUPS.find((g) => g.headingKey === 'nav.groups.workflow')
    expect(tos(workflow?.items ?? [])).toEqual(['/training', '/eval'])
  })

  it('exposes no operator/admin entry to tenant navigation', () => {
    expect(tos(ROUTE_MANIFEST).some((to) => to.startsWith('/admin'))).toBe(false)
    expect(tos(NAV_ITEMS).some((to) => to.startsWith('/admin'))).toBe(false)
  })

  it('manifest paths are unique', () => {
    expect(new Set(tos(ROUTE_MANIFEST)).size).toBe(ROUTE_MANIFEST.length)
  })
})
