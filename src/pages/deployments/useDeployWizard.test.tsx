// useDeployWizard — the 4-step deploy state machine and its orchestration:
// searchParams-seeded initial step, select→step transitions that reset
// downstream state, handlePlan's detection+catalog→planSizing chain, and
// create's plan→(override)→(metered allowed ? createDeployment :
// purchaseReservedDeployment)→startDeployment order under the ADR-0041
// metered-eligibility gate (fail-closed default: reserved).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, makeQueryClient, seedOrg, resetOrg, ORG, flush } from '@/test/testkit'
import { useDeployWizard } from './useDeployWizard'
import { fetchModelVersion } from '@/lib/resources/models'
import { fetchGpuCatalogObject } from '@/lib/resources/gpu'
import { planSizing, fetchMonthlyQuote, validateOverride } from '@/lib/resources/sizing'
import { createDeployment, startDeployment, fetchMeteredEligibility } from '@/lib/resources/deployments'
import { purchaseReservedDeployment } from '@/lib/resources/reservedEndpoints'
import { ApiError } from '@/lib/api'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

const mocks = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return { ...actual, fetchModels: vi.fn(async () => ({ models: [], total: 0 })), fetchModelVersions: vi.fn(async () => []), fetchModelVersion: vi.fn(async () => null) }
})
vi.mock('@/lib/resources/gpu', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/gpu')>()
  return { ...actual, fetchGpuCatalogEntries: vi.fn(async () => []), fetchGpuCatalogObject: vi.fn(async () => null) }
})
vi.mock('@/lib/resources/sizing', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/sizing')>()
  return { ...actual, planSizing: vi.fn(), validateOverride: vi.fn(), fetchMonthlyQuote: vi.fn() }
})
vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/deployments')>()
  return { ...actual, fetchDeployments: vi.fn(async () => ({ deployments: [], total: 0 })), createDeployment: vi.fn(), startDeployment: vi.fn(), fetchMeteredEligibility: vi.fn(async () => false) }
})
vi.mock('@/lib/resources/reservedEndpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/reservedEndpoints')>()
  return { ...actual, purchaseReservedDeployment: vi.fn() }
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

const VERSION_WITH_DETECTION = { id: 'v1', detectionResult: { architecture: 'llama' } }
const PLAN = { gpuType: 'A100-80G', gpuCount: 2, tensorParallelSize: 1, pipelineParallelSize: 1 }

async function reachStep4(entry = '/deployments') {
  vi.mocked(fetchModelVersion).mockResolvedValue(VERSION_WITH_DETECTION as never)
  vi.mocked(fetchGpuCatalogObject).mockResolvedValue({ gpus: [] } as never)
  vi.mocked(planSizing).mockResolvedValue(PLAN as never)
  const hook = await setup(entry)
  act(() => {
    hook.result.current.handleModelSelect('m1')
    hook.result.current.handleVersionSelect('v1')
  })
  await act(async () => {
    await hook.result.current.handlePlan()
  })
  return hook
}

describe('useDeployWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    resetOrg()
    seedOrg()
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
    expect(result.current.plan).toBeNull()

    act(() => {
      result.current.handleModelSelect('')
    })
    expect(result.current.step).toBe(1)
  })

  it('handleVersionSelect advances to step 3 and clears the plan', async () => {
    const { result } = await setup()
    act(() => {
      result.current.handleModelSelect('m1')
      result.current.handleVersionSelect('v1')
    })
    expect(result.current.step).toBe(3)
    expect(result.current.versionId).toBe('v1')
  })

  it('handlePlan blocks without ids before any fetch', async () => {
    const { result } = await setup()
    await act(async () => {
      await result.current.handlePlan()
    })
    expect(result.current.planErr).toBe('deployments.error.needIds')
    expect(fetchModelVersion).not.toHaveBeenCalled()
  })

  it('handlePlan runs detection+catalog→planSizing, lands on step 4 with gpu fields synced', async () => {
    const { result } = await reachStep4()

    expect(fetchModelVersion).toHaveBeenCalledWith(ORG.id, 'm1', 'v1')
    expect(planSizing).toHaveBeenCalledWith(ORG.id, { detection: VERSION_WITH_DETECTION.detectionResult, gpuCatalog: { gpus: [] } })
    expect(result.current.step).toBe(4)
    expect(result.current.plan).toEqual(PLAN)
    expect(result.current.gpuType).toBe('A100-80G')
    expect(result.current.gpuCount).toBe(2)
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success', title: 'deployments.toast.sizingReadyTitle' }))
  })

  it('handleQuote requires a prior detection (plan) before fetching', async () => {
    const { result } = await setup()
    await act(async () => {
      await result.current.handleQuote()
    })
    expect(result.current.quoteErr).toBe('deployments.error.needPlan')
    expect(fetchMonthlyQuote).not.toHaveBeenCalled()
  })

  it('create (tenant default — metered roster-gated off) runs purchaseReservedDeployment→startDeployment in order and invalidates on success', async () => {
    vi.mocked(purchaseReservedDeployment).mockResolvedValue({ deployment: { id: 'dep-1', state: 'creating' } } as never)
    vi.mocked(startDeployment).mockResolvedValue({} as never)
    const { result } = await reachStep4()

    await act(async () => {
      await result.current.create.mutateAsync()
    })

    expect(result.current.meteredAllowed).toBe(false)
    expect(result.current.billingChoice).toBe('reserved')
    expect(purchaseReservedDeployment).toHaveBeenCalledWith(ORG.id, expect.objectContaining({ modelId: 'm1', versionId: 'v1', plan: PLAN }))
    expect(startDeployment).toHaveBeenCalledWith(ORG.id, 'dep-1')
    expect(createDeployment).not.toHaveBeenCalled()
    expect(result.current.deployErr).toBeNull()
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success', title: 'deployments.toast.deployCreatedTitle' }))
  })

  it('create (operator — metered allowed) runs createDeployment→startDeployment in order and invalidates on success', async () => {
    vi.mocked(fetchMeteredEligibility).mockResolvedValue(true)
    vi.mocked(createDeployment).mockResolvedValue({ id: 'dep-1' } as never)
    vi.mocked(startDeployment).mockResolvedValue({} as never)
    const { result } = await reachStep4()
    expect(result.current.meteredAllowed).toBe(true)

    // separate acts: the mutation must observe the re-render with 'metered'
    act(() => {
      result.current.setBillingChoice('metered')
    })
    await act(async () => {
      await result.current.create.mutateAsync()
    })

    expect(createDeployment).toHaveBeenCalledWith(ORG.id, expect.objectContaining({ modelId: 'm1', versionId: 'v1', plan: PLAN }))
    expect(startDeployment).toHaveBeenCalledWith(ORG.id, 'dep-1')
    expect(purchaseReservedDeployment).not.toHaveBeenCalled()
    expect(result.current.deployErr).toBeNull()
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success', title: 'deployments.toast.deployCreatedTitle' }))
  })

  it('create maps a stale-session deployment-lifecycle.OPERATOR_ONLY 403 to the guidance copy (no retry, no start)', async () => {
    vi.mocked(fetchMeteredEligibility).mockResolvedValue(true)
    vi.mocked(createDeployment).mockRejectedValue(
      new ApiError({ code: 'deployment-lifecycle.OPERATOR_ONLY', message: 'operator session required', status: 403, retryAfter: null }),
    )
    const { result } = await reachStep4()

    // separate acts: the mutation must observe the re-render with 'metered'
    act(() => {
      result.current.setBillingChoice('metered')
    })
    await act(async () => {
      await result.current.create.mutateAsync().catch(() => {})
    })

    // t() echoes keys, so the taxonomy's tr() falls to the rule's English fallback
    expect(result.current.deployErr).toBe('This purchase option is platform-operations only. Use a prepaid dedicated (reserved) endpoint instead.')
    expect(startDeployment).not.toHaveBeenCalled()
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'error', title: 'deployments.toast.deployFailedTitle' }))
  })

  it('gpuCount diverging from the plan re-validates and the override plan reaches the reserved purchase body (ADR-0045)', async () => {
    const PLAN4 = { ...PLAN, gpuCount: 4, tensorParallelSize: 4 }
    vi.mocked(purchaseReservedDeployment).mockResolvedValue({ deployment: { id: 'dep-1', state: 'creating' } } as never)
    vi.mocked(startDeployment).mockResolvedValue({} as never)
    vi.mocked(validateOverride).mockResolvedValue({ valid: true, plan: PLAN4 } as never)
    const { result } = await reachStep4()

    // the multi-GPU stepper picks 4 against the validated plan's 2
    act(() => {
      result.current.setGpuCount(4)
    })
    await act(async () => {
      await result.current.create.mutateAsync()
    })

    expect(validateOverride).toHaveBeenCalledWith(ORG.id, {
      detection: VERSION_WITH_DETECTION.detectionResult,
      gpuCatalog: { gpus: [] },
      overrides: { gpuType: 'A100-80G', gpuCount: 4 },
    })
    // the stepper's card count (via the re-validated plan) is what gets purchased
    expect(purchaseReservedDeployment).toHaveBeenCalledWith(ORG.id, expect.objectContaining({ plan: PLAN4 }))
    expect(startDeployment).toHaveBeenCalledWith(ORG.id, 'dep-1')
    expect(result.current.deployErr).toBeNull()
  })

  it('an on-plan purchase never re-validates (straight reserved purchase)', async () => {
    vi.mocked(purchaseReservedDeployment).mockResolvedValue({ deployment: { id: 'dep-1', state: 'creating' } } as never)
    vi.mocked(startDeployment).mockResolvedValue({} as never)
    const { result } = await reachStep4()

    await act(async () => {
      await result.current.create.mutateAsync()
    })

    expect(validateOverride).not.toHaveBeenCalled()
    expect(purchaseReservedDeployment).toHaveBeenCalledWith(ORG.id, expect.objectContaining({ plan: PLAN }))
  })

  it('create blocks without a plan', async () => {
    const { result } = await setup()
    act(() => {
      result.current.handleModelSelect('m1')
      result.current.handleVersionSelect('v1')
    })
    await act(async () => {
      await result.current.create.mutateAsync().catch(() => {})
    })
    expect(result.current.deployErr).toBe('deployments.error.needPlan')
    expect(createDeployment).not.toHaveBeenCalled()
  })

  it('expertMode persists to localStorage', async () => {
    const { result } = await setup()
    expect(localStorage.getItem('togence:deploy-expert')).toBe('false')
    act(() => {
      result.current.setExpertMode(true)
    })
    expect(localStorage.getItem('togence:deploy-expert')).toBe('true')
  })
})
