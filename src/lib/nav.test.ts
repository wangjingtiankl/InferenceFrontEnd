// Manifest invariants — the C3 drift was a visible route missing from both mobile
// sets (contracts/reservations). These assertions make that class of drift a test
// failure instead of a silent unreachable page.

import { describe, it, expect } from 'vitest'
import {
  ROUTE_MANIFEST,
  NAV_ITEMS,
  HIDDEN_NAV_ITEMS,
  NAV_GROUPS,
  MOBILE_PRIMARY,
  MOBILE_OVERFLOW,
  DEEP_ROOTS,
  HIDDEN_FALLBACKS,
} from '@/lib/nav'
import type { RouteMeta } from '@/lib/nav'

const manifest: readonly RouteMeta[] = ROUTE_MANIFEST
const tos = (items: readonly { to: string }[]) => items.map((i) => i.to)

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

  it('NAV_GROUPS cover every non-solo visible entry exactly once, in manifest order', () => {
    const grouped = NAV_GROUPS.flatMap((g) => tos(g.items))
    const expected = tos(NAV_ITEMS).filter((to) => to !== '/dashboard')
    expect(grouped).toEqual(expected)
  })

  it('manifest paths are unique', () => {
    expect(new Set(tos(ROUTE_MANIFEST)).size).toBe(ROUTE_MANIFEST.length)
  })

  it('every hidden entry redirects to a visible route, and HIDDEN_FALLBACKS matches', () => {
    const visible = new Set(tos(NAV_ITEMS))
    const hidden = manifest.filter((e) => e.group === 'hidden')
    for (const e of hidden) {
      expect(e.redirectTo).toBeDefined()
      expect(visible.has(e.redirectTo!.split('?')[0]!)).toBe(true)
    }
    expect(Object.keys(HIDDEN_FALLBACKS).sort()).toEqual(tos(hidden).map((to) => to.slice(1)).sort())
    expect(tos(HIDDEN_NAV_ITEMS)).toEqual(tos(hidden))
  })

  it('hidden entries never appear in rail groups or mobile sets', () => {
    const hidden = new Set(tos(HIDDEN_NAV_ITEMS))
    const surfaced = [
      ...NAV_GROUPS.flatMap((g) => tos(g.items)),
      ...tos(MOBILE_PRIMARY),
      ...tos(MOBILE_OVERFLOW),
    ]
    expect(surfaced.filter((to) => hidden.has(to))).toEqual([])
  })

  it('DEEP_ROOTS matches manifest deep flags', () => {
    const expected = manifest.filter((e) => e.deep).map((e) => e.to.slice(1))
    expect([...DEEP_ROOTS].sort()).toEqual(expected.sort())
  })
})
