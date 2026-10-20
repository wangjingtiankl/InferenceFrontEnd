// Published reserved-endpoint packages (ADR-0041 Track B) — the BILLING
// price table, NOT the deploy path.
//
// SCOPE (map #40 Out of scope + #41 + #47 §五): the console's reserved wizard
// never reads this surface — it prices through `POST /deployments/reserved/quote`
// — but the Billing page still renders the published table, so the surface
// survives on the wire.
//
// The list is platform-wide, so the mock publishes every band regardless of
// the org's catalog. Figures mirror the backend basis exactly: the band's
// card-hour rate per GPU-second (GH #200 — repriced off source cost
// 2026-10-12) × card count × window seconds × tier multiplier, ceil'd to CNY
// cents.

import { fail, ok, type Route } from '../../router'
import { resolveOrg } from '../util'

const MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR: Record<string, number> = {
  '24G': 2.6,
  '48G': 5.5,
  '80G': 18,
  '80G-H': 33,
}

const MOCK_PACKAGE_TIERS: Record<string, { seconds: number; multiplier: number }> = {
  day: { seconds: 86_400, multiplier: 1.8 },
  week: { seconds: 604_800, multiplier: 1.4 },
  month: { seconds: 2_592_000, multiplier: 1.3 },
  quarter: { seconds: 7_776_000, multiplier: 1.15 },
}

/** VRAM floors, most-capable first — the band a non-member card satisfies
 *  (80G-H is membership-only, so it is never inferred; same rule as
 *  `src/lib/gpuBands.ts`). */
const MOCK_PACKAGE_BAND_FLOORS_GB = [80, 48, 24]
export const registryReservedPackagesRoutes: Route[] = [
  // GET /deployments/reserved/packages — the published price list the BILLING
  // page renders (ADR-0041 Track B). `gpuType` narrows to one band (a band
  // key, or a catalog card resolved by its VRAM floor — the mock catalog
  // carries no membership map, so a non-member card resolves by floor where
  // prod would refuse it); an unpriced value is a 400, never an empty list,
  // like the backend.
  //
  // SCOPE (map #40 Out of scope + #41 + #47 §五): this is the BILLING price
  // table, not the deploy path — the deploy wizard prices through the quote.
  {
    method: 'GET',
    pattern: '/deployments/reserved/packages',
    handler: (ctx) => {
      if (!resolveOrg(ctx).ok) return
      const gpuCountRaw = ctx.query.get('gpuCount')
      const gpuCount = gpuCountRaw === null ? 1 : Number(gpuCountRaw)
      if (!Number.isInteger(gpuCount) || gpuCount < 1) {
        return void fail(ctx, 400, 'core.INVALID_ARGUMENT', 'gpuCount must be a positive integer', { param: 'gpuCount' })
      }
      const gpuType = ctx.query.get('gpuType')
      let bands = Object.keys(MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR)
      if (gpuType !== null) {
        let band = gpuType in MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR ? gpuType : undefined
        if (band === undefined) {
          const vramMb = ctx.db.gpuTypes.find((g) => g.id === gpuType)?.vramMb
          const floor = vramMb === undefined ? undefined : MOCK_PACKAGE_BAND_FLOORS_GB.find((gb) => vramMb >= gb * 1024)
          band = floor === undefined ? undefined : `${floor}G`
        }
        if (band === undefined) {
          return void fail(ctx, 400, 'core.INVALID_ARGUMENT', `No published package for GPU type ${gpuType}`, { param: 'gpuType' })
        }
        bands = [band]
      }
      const packages = bands.flatMap((gpuBand) =>
        Object.entries(MOCK_PACKAGE_TIERS).map(([duration, tier]) => ({
          gpuBand,
          duration,
          seconds: tier.seconds,
          multiplier: tier.multiplier,
          priceCents: Math.ceil(
            ((MOCK_PACKAGE_RATE_CNY_PER_CARD_HOUR[gpuBand] as number) / 3600) *
              gpuCount *
              tier.seconds *
              tier.multiplier *
              100,
          ),
        })),
      )
      ok(ctx, 200, { gpuCount, packages })
    },
  },]
