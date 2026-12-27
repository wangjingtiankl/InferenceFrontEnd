import { beforeEach, describe, expect, it } from 'vitest'
import { peelEnvelope } from '../src/lib/transport'
import { callAsync, makeDb, demoCookie, ORG } from './testkit'
import type { Db } from './rows'
import type { DedicatedCatalogEntry } from '../src/lib/resources/dedicatedCatalog'

let db: Db
let cookie: Record<string, string>

beforeEach(async () => {
  db = makeDb().db
  cookie = await demoCookie(db)
})

describe('GET /dedicated-models (curated catalog mock)', () => {
  it('requires auth', async () => {
    const { res } = await callAsync(db, 'GET', `/dedicated-models?orgId=${ORG}`)
    expect(res.statusCode).toBe(401)
  })

  it('returns the union sample sorted by modelKey with no machine identities', async () => {
    const { res } = await callAsync(db, 'GET', `/dedicated-models?orgId=${ORG}`, { cookie })
    expect(res.statusCode).toBe(200)
    const page = peelEnvelope<{ models: DedicatedCatalogEntry[] }>(res.json())
    expect(page.models.length).toBeGreaterThanOrEqual(3)

    const keys = page.models.map((m) => m.modelKey)
    expect([...keys].sort()).toEqual(keys)

    const dedicatedOnly = page.models.find((m) => m.sources.length === 1 && m.sources[0] === 'dedicated')
    const hotOnly = page.models.find((m) => m.sources.length === 1 && m.sources[0] === 'hot-shelf')
    const union = page.models.find((m) => m.sources.includes('dedicated') && m.sources.includes('hot-shelf'))
    expect(dedicatedOnly).toBeTruthy()
    expect(hotOnly).toBeTruthy()
    expect(union).toBeTruthy()

    expect(page.models.some((m) => m.onShelf)).toBe(true)
    expect(page.models.some((m) => !m.onShelf)).toBe(true)
    expect(page.models.some((m) => m.shelfDcCount > 1)).toBe(true)

    for (const entry of page.models) {
      const fields = Object.keys(entry)
      expect(fields).not.toContain('providerId')
      expect(fields).not.toContain('sha256')
      expect(fields).not.toContain('gpuType')
      expect(fields).not.toContain('dc')
      expect(fields).not.toContain('dcs')
    }

    expect(typeof hotOnly!.revision).toBe('string')
    expect(hotOnly!.revision).not.toBe('')
    const stringValues = page.models
      .flatMap((m) => Object.values(m))
      .flatMap((v) => (Array.isArray(v) ? v : [v]))
      .filter((v): v is string => typeof v === 'string')
    const joined = stringValues.join('\n')
    expect(joined).not.toContain('westDC3')
    expect(joined).not.toContain('beijingDC2')
    expect(joined).not.toContain('neimengDC3')
  })
})
