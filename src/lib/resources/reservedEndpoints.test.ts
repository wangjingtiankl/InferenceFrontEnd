// reservedEndpoints resource — the wire contract of the reserved path
// (ADR-0052). These are the assertions that keep the boundary honest:
//
//  · the quote asks for FOUR usage numbers and names no machine field;
//  · the quote answers 200 in both cases — a refusal is a body, not an error;
//  · the purchase body carries the OPAQUE HANDLE and nothing else about the
//    machine; the handle IS the idempotency key, so no client key is sent;
//  · a replay of the same handle sends a byte-identical body, so the server
//    can answer 200 with the original deployment and skip the second debit.
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  quoteReservedEndpoint,
  purchaseReservedDeployment,
  fetchReservedPrice,
  renewReservedDeployment,
  reservedRefusalVerdict,
  resolveReservedStartupWait,
} from './reservedEndpoints'
import { mockFetchJson } from '@/test/fetch-stub'

const SELLABLE = {
  sellable: true,
  handle: '01JQUOTE',
  expiresAt: '2026-10-20T12:00:00.000Z',
  echo: { modelId: 'm1', versionId: 'v1', speedTps: 128, contextLength: 8192, peakConcurrency: 8 },
  tiers: [
    { duration: 'day', priceCents: 77_760, availability: 'available' },
    { duration: 'week', priceCents: 121_190, availability: 'available' },
    { duration: 'month', priceCents: 215_256, availability: 'available' },
    { duration: 'quarter', priceCents: 476_832, availability: 'unavailable' },
  ],
  warnings: [],
  startupClass: 'cold',
  startupEstimate: {
    samples: 3,
    p90Ms: null,
    observedMinMs: 280_666,
    observedMaxMs: 342_050,
    provenance: 'measured',
  },
}

const UNSELLABLE = {
  sellable: false,
  reasons: [{ code: 'over_limit', detail: 'beyond the sellable range' }],
  alternatives: [
    {
      kind: 'lower_speed',
      params: { modelId: 'm1', versionId: 'v1', speedTps: 64, contextLength: 8192, peakConcurrency: 8 },
    },
  ],
}

describe('resources/reservedEndpoints — the reserved wire contract (ADR-0052)', () => {
  const origFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = origFetch
    vi.restoreAllMocks()
  })

  it('quotes with the four usage numbers and names no machine field', async () => {
    const f = mockFetchJson(SELLABLE)
    globalThis.fetch = f as unknown as typeof fetch

    const quote = await quoteReservedEndpoint('org1', {
      modelId: 'm1',
      versionId: 'v1',
      speedTps: 128,
      contextLength: 16_384,
      peakConcurrency: 16,
    })

    expect(f.mock.calls[0]![0]).toBe('/api/deployments/reserved/quote?orgId=org1')
    const init = f.mock.calls[0]![1] as RequestInit
    expect(init.method).toBe('POST')
    const body = JSON.parse(String(init.body)) as Record<string, unknown>
    expect(body).toEqual({
      modelId: 'm1',
      versionId: 'v1',
      speedTps: 128,
      contextLength: 16_384,
      peakConcurrency: 16,
    })
    // No machine fact, no served-arithmetic choice, no client key.
    expect(body).not.toHaveProperty('gpuType')
    expect(body).not.toHaveProperty('gpuCount')
    expect(body).not.toHaveProperty('quantization')
    expect(body).not.toHaveProperty('plan')
    expect(body).not.toHaveProperty('idempotencyKey')
    expect(quote.sellable).toBe(true)
    if (!quote.sellable) throw new Error('unreachable')
    // ADR-0082 decisions 7/8 — the quote answers the first load's class and
    // the version band's measured window; neither names a machine.
    expect(quote.startupClass).toBe('cold')
    expect(quote.startupEstimate?.observedMaxMs).toBe(342_050)
  })

  it('a refusal is a 200 body, not an error — the reasons and the alternatives come with it', async () => {
    const f = mockFetchJson(UNSELLABLE)
    globalThis.fetch = f as unknown as typeof fetch

    const quote = await quoteReservedEndpoint('org1', {
      modelId: 'm1',
      versionId: 'v1',
      speedTps: 512,
      contextLength: 16_384,
      peakConcurrency: 16,
    })

    expect((f.mock.calls[0]![1] as RequestInit).method).toBe('POST')
    expect(quote.sellable).toBe(false)
    if (quote.sellable) throw new Error('unreachable')
    expect(quote.reasons[0]!.code).toBe('over_limit')
    // The counterfactual is a COMPLETE re-sendable declaration, not a patch.
    expect(quote.alternatives[0]!.params).toEqual({
      modelId: 'm1',
      versionId: 'v1',
      speedTps: 64,
      contextLength: 8192,
      peakConcurrency: 8,
    })
  })

  it('buys with the handle alone — no plan, no machine fact, no client key', async () => {
    const f = mockFetchJson({ deployment: { id: 'dep-1' }, paidCents: 121_190 })
    globalThis.fetch = f as unknown as typeof fetch

    await purchaseReservedDeployment('org1', {
      handle: '01JQUOTE',
      duration: 'week',
      name: 'my-endpoint',
      projectId: 'prj-1',
    })

    expect(f.mock.calls[0]![0]).toBe('/api/deployments/reserved?orgId=org1')
    const body = JSON.parse(String((f.mock.calls[0]![1] as RequestInit).body)) as Record<string, unknown>
    expect(body).toEqual({ handle: '01JQUOTE', duration: 'week', name: 'my-endpoint', projectId: 'prj-1' })
    expect(body).not.toHaveProperty('idempotencyKey')
    expect(body).not.toHaveProperty('modelId')
    expect(body).not.toHaveProperty('versionId')
    expect(body).not.toHaveProperty('plan')
  })

  it('a replay of the same handle sends a byte-identical body — the server dedupes, so no second debit', async () => {
    const f = mockFetchJson({ deployment: { id: 'dep-1' }, paidCents: 121_190 })
    globalThis.fetch = f as unknown as typeof fetch

    const payload = { handle: '01JQUOTE', duration: 'week', name: 'my-endpoint' } as const
    await purchaseReservedDeployment('org1', payload)
    await purchaseReservedDeployment('org1', payload)

    const first = String((f.mock.calls[0]![1] as RequestInit).body)
    const second = String((f.mock.calls[1]![1] as RequestInit).body)
    expect(second).toBe(first)
    // The handle is the only replay token: no per-call key that would make
    // the two purchases look like two different orders.
    expect(JSON.parse(second)).not.toHaveProperty('idempotencyKey')
  })

  it('reads the tier table of a bought endpoint', async () => {
    const f = mockFetchJson({ tiers: SELLABLE.tiers })
    globalThis.fetch = f as unknown as typeof fetch

    const table = await fetchReservedPrice('org1', 'dep-1')

    expect(f.mock.calls[0]![0]).toBe('/api/deployments/dep-1/reserved-price?orgId=org1')
    expect(table.tiers.map((tier) => tier.duration)).toEqual(['day', 'week', 'month', 'quarter'])
    expect(table.tiers[3]!.availability).toBe('unavailable')
  })

  it('renews with the CAS base and no client key', async () => {
    const f = mockFetchJson({ deployment: { id: 'dep-1' }, paidCents: 121_190 })
    globalThis.fetch = f as unknown as typeof fetch

    await renewReservedDeployment('org1', 'dep-1', 'month', '2026-11-20T12:00:00.000Z')

    expect(f.mock.calls[0]![0]).toBe('/api/deployments/dep-1/renew?orgId=org1')
    const body = JSON.parse(String((f.mock.calls[0]![1] as RequestInit).body)) as Record<string, unknown>
    expect(body).toEqual({ duration: 'month', expectedReservedUntil: '2026-11-20T12:00:00.000Z' })
    expect(body).not.toHaveProperty('idempotencyKey')
  })
})

describe('resources/reservedEndpoints — the quote startup wait (ADR-0082 / gh #76)', () => {
  // The quote ships TWO estimate shapes and no anchor instant. The console
  // must not blur them: a P90 is a P90, an interval is an interval, and the
  // below-floor branch never gets a ready time it was not given.
  it('resolves a P90 as a percentile with no ready time', () => {
    expect(
      resolveReservedStartupWait({
        samples: 24,
        p90Ms: 285_000,
        observedMinMs: 279_000,
        observedMaxMs: 342_050,
        provenance: 'derived',
      }),
    ).toEqual({ kind: 'percentile', samples: 24, p90Seconds: 285 })
  })

  it('resolves a below-floor window as an interval and invents no ETA', () => {
    expect(
      resolveReservedStartupWait({
        samples: 3,
        p90Ms: null,
        observedMinMs: 280_666,
        observedMaxMs: 342_050,
        provenance: 'measured',
      }),
    ).toEqual({ kind: 'interval', samples: 3, minSeconds: 281, maxSeconds: 342 })
  })

  it('resolves no estimate as null — never a console default', () => {
    expect(resolveReservedStartupWait(null)).toBeNull()
  })

  it('resolves a shape with neither a percentile nor a full interval as null', () => {
    expect(
      resolveReservedStartupWait({
        samples: 3,
        p90Ms: null,
        observedMinMs: 280_666,
        observedMaxMs: null,
        provenance: 'measured',
      }),
    ).toBeNull()
  })
})

describe('resources/reservedEndpoints — the refusal verdict (gh #74)', () => {
  // The wire has ONE over-limit code for two refusals: a declaration that is
  // too big, and a declaration the platform has no room behind. The panel's
  // copy follows the capacity refusal's detail — never the code alone — so a
  // sold-out band is not answered with "lower your declaration".
  it('a capacity refusal reads as no_capacity, not over_limit', () => {
    expect(
      reservedRefusalVerdict({
        code: 'over_limit',
        detail: 'the platform has no deliverable capacity for this configuration right now',
      }),
    ).toBe('no_capacity')
  })

  it('the wire that names the verdict in the code is read as-is', () => {
    expect(
      reservedRefusalVerdict({ code: 'no_capacity', detail: 'no deliverable provider behind a card that fits' }),
    ).toBe('no_capacity')
  })

  it('an over-limit refusal keeps its own verdict', () => {
    expect(reservedRefusalVerdict({ code: 'over_limit', detail: 'beyond the sellable range' })).toBe('over_limit')
  })

  it('a no_measurement refusal is never mistaken for capacity', () => {
    expect(reservedRefusalVerdict({ code: 'no_measurement', detail: 'nothing has been measured' })).toBe('no_measurement')
    // The capacity marker is only read on the code the platform sends it under.
    expect(reservedRefusalVerdict({ code: 'no_measurement', detail: 'no deliverable capacity' })).toBe('no_measurement')
  })

  it('a cold-start-budget refusal keeps its own verdict (gh #296, ADR-0088)', () => {
    // The fourth code shares the capacity AXIS with no_capacity but not its remedy:
    // waiting buys back a sold-out card, it never buys back a band whose measured
    // window sits over the delivery budget. So the panel must not fold it into the
    // "try again later" shape, and the platform's own detail must ride along.
    expect(
      reservedRefusalVerdict({
        code: 'cold_start_over_budget',
        detail: 'the measured ready window is over the committed cold-start budget',
      }),
    ).toBe('cold_start_over_budget')
  })
})
