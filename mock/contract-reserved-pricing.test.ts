// Contract test — the RESERVED tier table's PRICE SHAPE (split out of
// contract-reserved.test.ts to keep that file under the 500-line lint budget).
//
// The shape is the platform's, and it is the one thing a developer reads off
// the quote screen: base rate × window length × the duration multiplier
// (1.8 / 1.4 / 1.3 / 1.15 over the card-hour rate —
// F:/InferenceAndTrain/src/modules/deployment-lifecycle/service.ts:669-677,
// 766-776). The package is all-inclusive, so the unit multiplier DECAYS with
// the window and the TOTAL price grows ~linearly with it.
//
// The mock used to carry factors of 1 / 1.6 / 2.8 / 6 — the shape backwards:
// a quarter read as 6× a day, i.e. "a long commitment is nearly free", while
// the platform charges ~57×. The mock's BASE RATE stays its own (it never
// names a card, so it cannot use the platform's per-card-second rate) — the
// shape is what has to match.
import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, ORG } from './testkit'
import type { Db } from './rows'

let db: Db
let cookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  cookie = await demoCookie(db)
})

/** The measured seeded version — its detection ran, so the platform can
 *  promise for it. */
const MEASURED = { modelId: 'mdl_qwentest000000000000000', versionId: 'ver_qwenv10000000000000000' }

type Sellable = {
  sellable: true
  tiers: { duration: string; priceCents: number; availability: string }[]
}

describe('reserved tier pricing — the platform\'s shape', () => {
  it('a longer window costs ~linearly and its per-day price decays', async () => {
    const { res } = await callAsync(db, 'POST', `/deployments/reserved/quote?orgId=${ORG}`, {
      cookie,
      body: { ...MEASURED, speedTps: 128, contextLength: 8192, peakConcurrency: 8 },
    })
    expect(res.statusCode).toBe(200)
    const sellable = peelEnvelope<Sellable>(res.json())
    expect(sellable.sellable).toBe(true)
    const price = new Map(sellable.tiers.map((t) => [t.duration, t.priceCents]))
    const day = price.get('day')!
    const week = price.get('week')!
    const month = price.get('month')!
    const quarter = price.get('quarter')!

    // The total grows with the window...
    expect(day).toBeGreaterThan(0)
    expect(week).toBeGreaterThan(day)
    expect(month).toBeGreaterThan(week)
    expect(quarter).toBeGreaterThan(month)

    // ...~LINEARLY: the platform's multipliers (1.8 / 1.4 / 1.3 / 1.15) sit
    // over seconds × rate, so a quarter is ~57× a day (90 × 1.15 / 1.8).
    expect(quarter / day).toBeGreaterThan(50)
    expect(quarter / day).toBeLessThan(65)

    // The package is all-inclusive, so the per-day price DECAYS with the
    // window (the platform's decaying multiplier) — it never grows.
    const perDay = (cents: number, days: number) => cents / days
    expect(perDay(week, 7)).toBeLessThan(perDay(day, 1))
    expect(perDay(month, 30)).toBeLessThan(perDay(week, 7))
    expect(perDay(quarter, 90)).toBeLessThan(perDay(month, 30))
  })
})
