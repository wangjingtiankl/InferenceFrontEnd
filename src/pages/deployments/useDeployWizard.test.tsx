// useDeployWizard — the deploy wizard's step machine and its orchestration:
// searchParams-seeded initial step, select→step transitions that drop a
// stale quote, the declaration→quote→purchase chain, and the ONE request
// the purchase makes.
//
// ADR-0052 decision 2: the RESERVED path buys with a QUOTE HANDLE and never
// with a plan. The tests below pin that: the reserved purchase body carries
// a handle and no machine field, and a declaration change invalidates the
// quote so a stale handle can never be bought.
//
// ADR-0052 §#51: the MENU is the source of the rungs — the console draws
// its three lists from it and snaps the declaration onto them — and the
// quote is LIVE: it re-solves on every change of the declaration, so the
// console never asks for a price and never holds a stale one.
//
// 付款即启动 (map #50 / #48): the purchase STARTS the endpoint. The wizard
// issues exactly one request — there is no second PATCH {action:'start'}.
//
// The quote is a discriminated union on `sellable` (ADR-0052): a sellable
// quote carries the handle, the promise (`echo` — the ladder-normalized
// numbers the platform priced) and the four tiers; a refusal carries the
// named reasons and the counterfactuals that would sell. A refusal is never
// purchasable.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, makeQueryClient, seedOrg, resetOrg, ORG, flush, flushTask } from '@/test/testkit'
import { useDeployWizard } from './useDeployWizard'
import { startDeployment } from '@/lib/resources/deployments'
import { fetchReservedOptions, purchaseReservedDeployment, quoteReservedEndpoint } from '@/lib/resources/reservedEndpoints'
import { ApiError } from '@/lib/api'
import { onPreferenceStorageFailure, type PreferenceStorageFailure } from '@/lib/preferences'
import type * as modelsModule from '@/lib/resources/models'
import type * as deploymentsModule from '@/lib/resources/deployments'
import type * as reservedModule from '@/lib/resources/reservedEndpoints'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

const mocks = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof modelsModule>()
  return { ...actual, fetchModels: vi.fn(async () => ({ models: [], total: 0 })), fetchModelVersions: vi.fn(async () => []) }
})
vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof deploymentsModule>()
  return { ...actual, fetchDeployments: vi.fn(async () => ({ deployments: [], total: 0 })), startDeployment: vi.fn() }
})
vi.mock('@/lib/resources/reservedEndpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof reservedModule>()
  return { ...actual, purchaseReservedDeployment: vi.fn(), quoteReservedEndpoint: vi.fn(), fetchReservedOptions: vi.fn() }
})

async function setup(entry = '/deployments') {
  const qc = makeQueryClient()
  const hook = renderHook(
    () => useDeployWizard(),
    (node: ReactElement) => (
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[entry]}>{node}</MemoryRouter>
      </QueryClientProvider>
    ),
  )
  await flush()
  return hook
}

/** The MENU (ADR-0052 §#51) — what the platform can back for this model
 *  version. It is a MATRIX: the concurrency depends on the speed AND on the
 *  context, so the console must narrow the lists as the buyer moves. */
const MENU = {
  sellable: true,
  speeds: [
    { speedTps: 32, contexts: [{ contextLength: 4096, peakConcurrency: [2, 4] }] },
    { speedTps: 64, contexts: [{ contextLength: 8192, peakConcurrency: [4, 8] }] },
    {
      speedTps: 128,
      contexts: [
        { contextLength: 8192, peakConcurrency: [8, 16] },
        { contextLength: 16384, peakConcurrency: [16] },
      ],
    },
    { speedTps: 256, contexts: [{ contextLength: 16384, peakConcurrency: [16, 32] }] },
  ],
} as const

/** A sellable quote: the handle, the promise the platform priced (`echo` —
 *  the ladder-normalized rungs) and the four tiers. No machine fact appears —
 *  the wire has no field for one (ADR-0052 decision 2). */
const QUOTE = {
  sellable: true,
  handle: 'quote-handle-1',
  expiresAt: new Date(Date.now() + 1_800_000).toISOString(),
  echo: { modelId: 'm1', versionId: 'v1', speedTps: 128, contextLength: 8192, peakConcurrency: 8 },
  tiers: [
    { duration: 'day', priceCents: 77_760, availability: 'available' },
    { duration: 'week', priceCents: 121_190, availability: 'available' },
    { duration: 'month', priceCents: 215_256, availability: 'available' },
    { duration: 'quarter', priceCents: 476_832, availability: 'available' },
  ],
  warnings: [],
} as const

/** A refusal: the named reason plus the counterfactual that would sell. The
 *  alternative's params are a COMPLETE declaration of their own. */
const REFUSAL = {
  sellable: false,
  reasons: [{ code: 'over_limit', detail: 'beyond the sellable range' }],
  alternatives: [
    {
      kind: 'lower_speed',
      params: { modelId: 'm1', versionId: 'v1', speedTps: 32, contextLength: 4096, peakConcurrency: 4 },
    },
  ],
} as const

/** The RESERVED path's step 4: model + version + a sellable quote. No plan is
 *  involved — the reserved path never sizes a machine. */
async function reachReservedStep4(entry = '/deployments') {
  vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
  const hook = await setup(entry)
  act(() => {
    hook.result.current.handleModelSelect('m1')
    hook.result.current.handleVersionSelect('v1')
  })
  // The quote is LIVE (§#51): the menu lands, the declaration snaps onto it
  // and the quote re-solves without the buyer pressing anything.
  await flush()
  await flushTask()
  act(() => {
    hook.result.current.handleReservedContinue()
  })
  return hook
}

/** The RESERVED path refused: the reasons and the counterfactuals are in the
 *  quote body, and the buyer stays on the declaration step. */
async function reachRefusal(entry = '/deployments') {
  vi.mocked(quoteReservedEndpoint).mockResolvedValue(REFUSAL as never)
  const hook = await setup(entry)
  act(() => {
    hook.result.current.handleModelSelect('m1')
    hook.result.current.handleVersionSelect('v1')
  })
  await flush()
  await flushTask()
  return hook
}

describe('useDeployWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    resetOrg()
    seedOrg()
    vi.mocked(fetchReservedOptions).mockResolvedValue(MENU as never)
  })

  it('seeds step from searchParams: both ids → 3, model only → 2, none → 1', async () => {
    expect((await setup('/deployments?modelId=m1&versionId=v1')).result.current.step).toBe(3)
    expect((await setup('/deployments?modelId=m1')).result.current.step).toBe(2)
    expect((await setup('/deployments')).result.current.step).toBe(1)
  })

  it('handleModelSelect advances to step 2 and resets downstream state', async () => {
    const { result } = await setup('/deployments?modelId=m1&versionId=v1')
    expect(result.current.step).toBe(3)

    act(() => {
      result.current.handleModelSelect('m9')
    })
    expect(result.current.step).toBe(2)
    expect(result.current.modelId).toBe('m9')
    expect(result.current.versionId).toBe('')

    act(() => {
      result.current.handleModelSelect('')
    })
    expect(result.current.step).toBe(1)
  })

  it('handleVersionSelect advances to step 3', async () => {
    const { result } = await setup()
    act(() => {
      result.current.handleModelSelect('m1')
      result.current.handleVersionSelect('v1')
    })
    expect(result.current.step).toBe(3)
    expect(result.current.versionId).toBe('v1')
  })

  it('create buys with the HANDLE and starts nothing client-side — one request, one purchase', async () => {
    vi.mocked(purchaseReservedDeployment).mockResolvedValue({ deployment: { id: 'dep-1', state: 'provisioning' } } as never)
    const { result } = await reachReservedStep4()

    await act(async () => {
      await result.current.create.mutateAsync()
    })

    // ADR-0052 decision 2: the body carries the OPAQUE HANDLE and no plan.
    // A machine fact on this body would put the card back in front of the
    // buyer.
    expect(purchaseReservedDeployment).toHaveBeenCalledTimes(1)
    expect(purchaseReservedDeployment).toHaveBeenCalledWith(
      ORG.id,
      expect.objectContaining({ handle: QUOTE.handle, duration: 'week' }),
    )
    const body = vi.mocked(purchaseReservedDeployment).mock.calls[0]![1] as Record<string, unknown>
    expect(body).not.toHaveProperty('plan')
    expect(body).not.toHaveProperty('gpuType')
    expect(body).not.toHaveProperty('gpuCount')
    // The handle IS the idempotency key — a client key would break the
    // server-side replay, so none is sent.
    expect(body).not.toHaveProperty('idempotencyKey')
    // The handle carries the model and the version; the body must not.
    expect(body).not.toHaveProperty('modelId')
    expect(body).not.toHaveProperty('versionId')
    // 付款即启动: the purchase brings the endpoint up — the console never
    // sends a second PATCH {action:'start'}.
    expect(startDeployment).not.toHaveBeenCalled()
    expect(result.current.deployErr).toBeNull()
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success', title: 'deployments.toast.deployCreatedTitle' }))
  })

  it('create sends the name and the optional project, and nothing else', async () => {
    vi.mocked(purchaseReservedDeployment).mockResolvedValue({ deployment: { id: 'dep-1', state: 'provisioning' } } as never)
    const { result } = await reachReservedStep4()

    act(() => {
      result.current.setName('my-endpoint')
      result.current.setProjectId('proj-1')
    })
    await act(async () => {
      await result.current.create.mutateAsync()
    })

    const body = vi.mocked(purchaseReservedDeployment).mock.calls[0]![1] as Record<string, unknown>
    expect(body).toEqual({ handle: QUOTE.handle, duration: 'week', name: 'my-endpoint', projectId: 'proj-1' })
  })

  it('the reserved quote asks for the three usage numbers and nothing machine-facing', async () => {
    const { result } = await setup()
    act(() => {
      result.current.handleModelSelect('m1')
      result.current.handleVersionSelect('v1')
      result.current.setReservedSpeedTps(128)
      result.current.setReservedContextLength(16_384)
      result.current.setReservedConcurrency(16)
    })
    await flush()
    await flushTask()

    // The quote is LIVE (§#51): it re-solves on every change, so the LAST
    // call is the declaration the console ended on.
    const last = vi.mocked(quoteReservedEndpoint).mock.calls.at(-1)!
    expect(last[0]).toBe(ORG.id)
    expect(last[1]).toEqual({
      modelId: 'm1',
      versionId: 'v1',
      speedTps: 128,
      contextLength: 16_384,
      peakConcurrency: 16,
    })
    const body = last[1] as Record<string, unknown>
    expect(body).not.toHaveProperty('gpuType')
    expect(body).not.toHaveProperty('gpuCount')
    expect(body).not.toHaveProperty('plan')
    // The served arithmetic is the platform's choice (ADR-0052 decision 6) —
    // the buyer never names it.
    expect(body).not.toHaveProperty('quantization')
    expect(result.current.reservedSellable?.handle).toBe(QUOTE.handle)
    // The live quote never moves the buyer on its own: the purchase step
    // opens when the buyer asks for it.
    expect(result.current.step).toBe(3)
    expect(result.current.canShowStep4).toBe(true)
  })

  it('the menu is the source of the rungs — the declaration snaps onto them', async () => {
    const { result } = await setup()
    act(() => {
      result.current.handleModelSelect('m1')
      result.current.handleVersionSelect('v1')
    })
    await flush()
    await flushTask()

    // The default declaration (64 tok/s · 8192 ctx · 8×) is a rung the menu
    // publishes, so it is priced as it stands.
    expect(result.current.reservedSpeedTps).toBe(64)
    expect(result.current.reservedContextLength).toBe(8192)
    expect(result.current.reservedConcurrency).toBe(8)

    // A rung the menu does NOT publish is snapped onto the one it does:
    // 32768 ctx is not offered at 64 tok/s — 8192 is.
    act(() => {
      result.current.setReservedContextLength(32_768)
    })
    await flush()
    expect(result.current.reservedContextLength).toBe(8192)
    // The concurrency follows the context it was priced with.
    expect(result.current.reservedConcurrency).toBe(8)
    const last = vi.mocked(quoteReservedEndpoint).mock.calls.at(-1)!
    expect(last[1]).toMatchObject({ speedTps: 64, contextLength: 8192, peakConcurrency: 8 })
  })

  it('the quote re-solves on every change of the declaration (§#51)', async () => {
    const { result } = await setup()
    act(() => {
      result.current.handleModelSelect('m1')
      result.current.handleVersionSelect('v1')
    })
    await flush()
    const before = vi.mocked(quoteReservedEndpoint).mock.calls.length
    expect(before).toBeGreaterThan(0)

    act(() => {
      result.current.setReservedSpeedTps(256)
    })
    await flush()
    await flushTask()

    // A second quote was solved — the console never asks for a price, the
    // price follows the declaration.
    expect(vi.mocked(quoteReservedEndpoint).mock.calls.length).toBe(before + 1)
    const last = vi.mocked(quoteReservedEndpoint).mock.calls.at(-1)!
    // 256 tok/s publishes 16384 ctx and 16 concurrent streams.
    expect(last[1]).toMatchObject({ speedTps: 256, contextLength: 16_384, peakConcurrency: 16 })
  })

  it("the quote's echo is the promise the wizard carries — the platform's normalized rungs", async () => {
    const { result } = await reachReservedStep4()
    expect(result.current.reservedSellable?.echo).toEqual(QUOTE.echo)
    // The tiers come from the quote, one row per purchasable window.
    expect(result.current.reservedSellable?.tiers.map((tier) => tier.duration)).toEqual(['day', 'week', 'month', 'quarter'])
  })

  it('an unsellable quote keeps the buyer on the declaration step and carries the reasons and the alternatives', async () => {
    const { result } = await reachRefusal()
    expect(result.current.reservedSellable).toBeNull()
    expect(result.current.reservedRefusal?.reasons).toEqual(REFUSAL.reasons)
    expect(result.current.reservedRefusal?.alternatives).toEqual(REFUSAL.alternatives)
    // Nothing to buy: the purchase step stays shut.
    expect(result.current.canShowStep4).toBe(false)
    expect(result.current.step).toBe(3)
  })

  it('adopting an alternative replaces the whole declaration and re-quotes with its params', async () => {
    const { result } = await reachRefusal()
    vi.mocked(quoteReservedEndpoint).mockClear()

    act(() => {
      result.current.adoptAlternative(REFUSAL.alternatives[0])
    })
    await flush()
    await flushTask()

    expect(quoteReservedEndpoint).toHaveBeenCalledWith(ORG.id, REFUSAL.alternatives[0].params)
    // The declaration now IS the alternative's — a counterfactual replaces it
    // wholesale, it is not a client-side tweak of the typed numbers.
    expect(result.current.reservedSpeedTps).toBe(32)
    expect(result.current.reservedContextLength).toBe(4096)
    expect(result.current.reservedConcurrency).toBe(4)
  })

  it('changing the declaration invalidates the quote — a stale handle can never be bought', async () => {
    const { result } = await reachReservedStep4()
    expect(result.current.reservedQuote).not.toBeNull()

    act(() => {
      result.current.setReservedSpeedTps(256)
    })

    expect(result.current.reservedQuote).toBeNull()
    // And the purchase refuses rather than buying the old promise.
    vi.mocked(purchaseReservedDeployment).mockResolvedValue({ deployment: { id: 'dep-1', state: 'provisioning' } } as never)
    await act(async () => {
      await result.current.create.mutateAsync().catch(() => {})
    })
    expect(purchaseReservedDeployment).not.toHaveBeenCalled()
    expect(result.current.deployErr).toBe('deployments.error.needQuote')
  })

  it('changing the model or version invalidates the quote too', async () => {
    const { result } = await reachReservedStep4()
    act(() => {
      result.current.handleVersionSelect('v2')
    })
    expect(result.current.reservedQuote).toBeNull()
  })

  it('create blocks without a quote', async () => {
    const { result } = await setup()
    act(() => {
      result.current.handleModelSelect('m1')
      result.current.handleVersionSelect('v1')
    })
    await act(async () => {
      await result.current.create.mutateAsync().catch(() => {})
    })
    expect(result.current.deployErr).toBe('deployments.error.needQuote')
    expect(purchaseReservedDeployment).not.toHaveBeenCalled()
  })

  it('create blocks on a REFUSED quote — a refusal is not purchasable', async () => {
    const { result } = await reachRefusal()
    await act(async () => {
      await result.current.create.mutateAsync().catch(() => {})
    })
    expect(result.current.deployErr).toBe('deployments.error.needQuote')
    expect(purchaseReservedDeployment).not.toHaveBeenCalled()
  })

  it('create surfaces a failed purchase and starts nothing', async () => {
    vi.mocked(purchaseReservedDeployment).mockRejectedValue(
      new ApiError({ code: 'deployment-lifecycle.RESERVED_QUOTE_EXPIRED', message: 'handle expired', status: 409, retryAfter: null }),
    )
    const { result } = await reachReservedStep4()

    await act(async () => {
      await result.current.create.mutateAsync().catch(() => {})
    })

    expect(result.current.deployErr).not.toBeNull()
    expect(startDeployment).not.toHaveBeenCalled()
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error', title: 'deployments.toast.deployFailedTitle' }))
  })

  it('expertMode persists to localStorage and restores saved state', async () => {
    const { result } = await setup()
    expect(localStorage.getItem('togence:deploy-expert')).toBe('false')
    act(() => {
      result.current.setExpertMode(true)
    })
    expect(localStorage.getItem('togence:deploy-expert')).toBe('true')

    const restored = await setup()
    expect(restored.result.current.expertMode).toBe(true)
  })

  it('blocked or full localStorage never blocks the wizard and reports expertMode persistence failures (#88)', async () => {
    const readErr = new DOMException('Storage blocked', 'SecurityError')
    const writeErr = new DOMException('Quota exceeded', 'QuotaExceededError')
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw readErr
    })
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw writeErr
    })
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const failures: PreferenceStorageFailure[] = []
    const unsubscribe = onPreferenceStorageFailure((f) => failures.push(f))

    try {
      const { result } = await setup()
      expect(result.current.expertMode).toBe(false)

      act(() => {
        result.current.setExpertMode(true)
        result.current.handleModelSelect('m1')
        result.current.handleVersionSelect('v1')
      })

      expect(result.current.expertMode).toBe(true)
      expect(result.current.step).toBe(3)
      expect(warnSpy).toHaveBeenCalled()
      expect(failures).toEqual(
        expect.arrayContaining([
          { operation: 'read', key: 'togence:deploy-expert', error: readErr },
          { operation: 'write', key: 'togence:deploy-expert', error: writeErr },
        ]),
      )
    } finally {
      unsubscribe()
      getItemSpy.mockRestore()
      setItemSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })
})
