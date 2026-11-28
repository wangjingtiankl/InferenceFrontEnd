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

    expect(day).toBeGreaterThan(0)
    expect(week).toBeGreaterThan(day)
    expect(month).toBeGreaterThan(week)
    expect(quarter).toBeGreaterThan(month)

    expect(quarter / day).toBeGreaterThan(50)
    expect(quarter / day).toBeLessThan(65)

    const perDay = (cents: number, days: number) => cents / days
    expect(perDay(week, 7)).toBeLessThan(perDay(day, 1))
    expect(perDay(month, 30)).toBeLessThan(perDay(week, 7))
    expect(perDay(quarter, 90)).toBeLessThan(perDay(month, 30))
  })
})
