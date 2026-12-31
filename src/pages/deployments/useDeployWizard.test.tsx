import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, makeQueryClient, seedOrg, resetOrg, ORG, flush, flushTask } from '@/test/testkit'
import { useDeployWizard } from './useDeployWizard'
import { startDeployment } from '@/lib/resources/deployments'
import { fetchModels, fetchModelVersions } from '@/lib/resources/models'
import { fetchReservedOptions, purchaseReservedDeployment, quoteReservedEndpoint } from '@/lib/resources/reservedEndpoints'
import { ApiError } from '@/lib/api'
import { onPreferenceStorageFailure, type PreferenceStorageFailure } from '@/lib/preferences'
import { deployDraftKey } from '@/lib/storageKeys'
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

const mountedHooks: Array<{ unmount: () => void }> = []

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
  mountedHooks.push(hook)
  await flush()
  return hook
}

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

async function reachReservedStep4(entry = '/deployments') {
  vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
  const hook = await setup(entry)
  act(() => {
    hook.result.current.handleModelSelect('m1')
    hook.result.current.handleVersionSelect('v1')
  })
  await flush()
  await flushTask()
  act(() => {
    hook.result.current.handleReservedContinue()
  })
  return hook
}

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

  afterEach(() => {
    for (const hook of mountedHooks.splice(0)) hook.unmount()
  })

  it('seeds step from searchParams: both ids → 3, model only → 2, none → 1', async () => {
    expect((await setup('/deployments?modelId=m1&versionId=v1')).result.current.step).toBe(3)
    sessionStorage.removeItem(deployDraftKey(ORG.id))
    expect((await setup('/deployments?modelId=m1')).result.current.step).toBe(2)
    sessionStorage.removeItem(deployDraftKey(ORG.id))
    expect((await setup('/deployments')).result.current.step).toBe(1)
  })

  it('restores an abandoned deploy plan for the same org when no ids are in the URL', async () => {
    sessionStorage.setItem(
      deployDraftKey(ORG.id),
      new URLSearchParams({
        modelId: 'm9',
        versionId: 'v9',
        name: 'kept-plan',
        projectId: 'proj-9',
        duration: 'week',
        speedTps: '16',
        contextLength: '2048',
        speedRtf: '0',
        concurrency: '2',
      }).toString(),
    )
    const { result } = await setup('/deployments')
    expect(result.current.modelId).toBe('m9')
    expect(result.current.versionId).toBe('v9')
    expect(result.current.name).toBe('kept-plan')
    expect(result.current.projectId).toBe('proj-9')
    expect(result.current.step).toBe(3)
    expect(result.current.reservedDuration).toBe('week')
  })

  it('does not restore a draft for a different version than the URL selection', async () => {
    sessionStorage.setItem(
      deployDraftKey(ORG.id),
      new URLSearchParams({
        modelId: 'm9',
        versionId: 'v9',
        name: 'kept-plan',
        projectId: 'proj-9',
        duration: 'week',
        speedTps: '16',
        contextLength: '2048',
        speedRtf: '0',
        concurrency: '2',
      }).toString(),
    )
    const { result } = await setup('/deployments?modelId=m1&versionId=v1')
    expect(result.current.modelId).toBe('m1')
    expect(result.current.versionId).toBe('v1')
    expect(result.current.name).toBe('')
  })

  it('seeds step 3 from a versionId-only deep link', async () => {
    const { result } = await setup('/deployments?versionId=v1')
    expect(result.current.step).toBe(3)
    expect(result.current.versionId).toBe('v1')
  })

  it('resolves the model owning a preselected versionId without clearing it, and stays on step 3', async () => {
    vi.mocked(fetchModels).mockResolvedValue({
      models: [{ id: 'm1', defaultVersionId: 'v-other' }],
      total: 1,
    } as never)
    vi.mocked(fetchModelVersions).mockResolvedValue([
      { id: 'v1', modelId: 'm1', lifecycleState: 'available' },
    ] as never)

    const { result } = await setup('/deployments?versionId=v1')
    await flush()
    await flushTask()

    expect(result.current.modelId).toBe('m1')
    expect(result.current.versionId).toBe('v1')
    expect(result.current.step).toBe(3)
    expect(fetchModelVersions).toHaveBeenCalledWith(ORG.id, 'm1')
  })

  it('resolves a versionId that is a model defaultVersionId', async () => {
    vi.mocked(fetchModels).mockResolvedValue({
      models: [{ id: 'm2', defaultVersionId: 'v9' }],
      total: 1,
    } as never)
    vi.mocked(fetchModelVersions).mockResolvedValue([] as never)

    const { result } = await setup('/deployments?versionId=v9')
    await flush()
    await flushTask()

    expect(result.current.modelId).toBe('m2')
    expect(result.current.versionId).toBe('v9')
    expect(result.current.step).toBe(3)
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

  it('submitDeploy coalesces rapid repeat clicks into one purchase', async () => {
    let releasePurchase: ((value: never) => void) | null = null
    vi.mocked(purchaseReservedDeployment).mockImplementation(
      () =>
        new Promise<never>((resolve) => {
          releasePurchase = resolve
        }),
    )
    const { result } = await reachReservedStep4()

    await act(async () => {
      result.current.submitDeploy()
      result.current.submitDeploy()
      result.current.submitDeploy()
    })
    expect(purchaseReservedDeployment).toHaveBeenCalledTimes(1)

    await act(async () => {
      releasePurchase?.({ deployment: { id: 'dep-1', state: 'provisioning' } } as never)
    })
    await flush()
    await flushTask()

    await act(async () => {
      result.current.submitDeploy()
    })
    expect(purchaseReservedDeployment).toHaveBeenCalledTimes(2)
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

    expect(purchaseReservedDeployment).toHaveBeenCalledTimes(1)
    expect(purchaseReservedDeployment).toHaveBeenCalledWith(
      ORG.id,
      expect.objectContaining({ handle: QUOTE.handle, duration: 'day' }),
    )
    const body = vi.mocked(purchaseReservedDeployment).mock.calls[0]![1] as Record<string, unknown>
    expect(body).not.toHaveProperty('plan')
    expect(body).not.toHaveProperty('gpuType')
    expect(body).not.toHaveProperty('gpuCount')
    expect(body).not.toHaveProperty('idempotencyKey')
    expect(body).not.toHaveProperty('modelId')
    expect(body).not.toHaveProperty('versionId')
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
    expect(body).toEqual({ handle: QUOTE.handle, duration: 'day', name: 'my-endpoint', projectId: 'proj-1' })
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
    expect(body).not.toHaveProperty('quantization')
    expect(result.current.reservedSellable?.handle).toBe(QUOTE.handle)
    expect(result.current.reservedDuration).toBe('day')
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

    expect(result.current.reservedSpeedTps).toBe(32)
    expect(result.current.reservedContextLength).toBe(4096)
    expect(result.current.reservedConcurrency).toBe(2)

    act(() => {
      result.current.setReservedContextLength(32_768)
    })
    await flush()
    expect(result.current.reservedContextLength).toBe(4096)
    expect(result.current.reservedConcurrency).toBe(2)
    const last = vi.mocked(quoteReservedEndpoint).mock.calls.at(-1)!
    expect(last[1]).toMatchObject({ speedTps: 32, contextLength: 4096, peakConcurrency: 2 })
  })

  it('the quote re-solves on every change of the declaration (§#51)', async () => {
    const { result } = await setup()
    act(() => {
      result.current.handleModelSelect('m1')
      result.current.handleVersionSelect('v1')
    })
    await flush()
    await flushTask()
    const before = vi.mocked(quoteReservedEndpoint).mock.calls.length
    expect(before).toBeGreaterThan(0)

    act(() => {
      result.current.setReservedSpeedTps(256)
    })
    await flush()
    await flushTask()

    expect(vi.mocked(quoteReservedEndpoint).mock.calls.length).toBe(before + 1)
    const last = vi.mocked(quoteReservedEndpoint).mock.calls.at(-1)!
    expect(last[1]).toMatchObject({ speedTps: 256, contextLength: 16_384, peakConcurrency: 16 })
  })

  it("the quote's echo is the promise the wizard carries — the platform's normalized rungs", async () => {
    const { result } = await reachReservedStep4()
    expect(result.current.reservedSellable?.echo).toEqual(QUOTE.echo)
    expect(result.current.reservedSellable?.tiers.map((tier) => tier.duration)).toEqual(['day', 'week', 'month', 'quarter'])
  })

  it('falls back to the first buyable tier when 包天 is unavailable', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue({
      ...QUOTE,
      tiers: QUOTE.tiers.map((tier) => tier.duration === 'day' ? { ...tier, availability: 'unavailable' } : tier),
    } as never)
    const { result } = await setup()
    act(() => {
      result.current.handleModelSelect('m1')
      result.current.handleVersionSelect('v1')
    })
    await flush()
    await flushTask()

    expect(result.current.reservedDuration).toBe('week')
  })

  it('an unsellable quote keeps the buyer on the declaration step and carries the reasons and the alternatives', async () => {
    const { result } = await reachRefusal()
    expect(result.current.reservedSellable).toBeNull()
    expect(result.current.reservedRefusal?.reasons).toEqual(REFUSAL.reasons)
    expect(result.current.reservedRefusal?.alternatives).toEqual(REFUSAL.alternatives)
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
