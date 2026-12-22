import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ApiError } from '@/lib/api'
import { makeQueryClient, flush, flushTask, ORG, resetOrg, seedOrg } from '@/test/testkit'
import { OperatorMeteredDeployPanel } from './OperatorMeteredDeployPanel'
import { createMeteredDeployment, fetchMeteredEligibility, startDeployment } from '@/lib/resources/deployments'
import { fetchModelVersions } from '@/lib/resources/models'
import { computeSizingPlan, fetchGpuCatalog } from '@/lib/resources/sizing'
import type * as deploymentsModule from '@/lib/resources/deployments'
import type * as modelsModule from '@/lib/resources/models'
import type * as sizingModule from '@/lib/resources/sizing'
import type * as reactI18next from 'react-i18next'
import type { Model } from '@/types/api'

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof reactI18next>()
  return { ...actual, useTranslation: () => ({ t: (k: string) => `«${k}»` }) }
})

const mocks = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof deploymentsModule>()
  return {
    ...actual,
    fetchMeteredEligibility: vi.fn(),
    createMeteredDeployment: vi.fn(),
    startDeployment: vi.fn(),
  }
})

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof modelsModule>()
  return { ...actual, fetchModelVersions: vi.fn() }
})

vi.mock('@/lib/resources/sizing', async (importOriginal) => {
  const actual = await importOriginal<typeof sizingModule>()
  return { ...actual, fetchGpuCatalog: vi.fn(), computeSizingPlan: vi.fn() }
})

const MODELS: Model[] = [
  {
    id: 'mdl_1',
    orgId: ORG.id,
    name: 'qwen3.8-hub',
    defaultVersionId: 'ver_1',
    lifecycleState: 'active',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
]

const VERSIONS = [
  {
    id: 'ver_1',
    orgId: ORG.id,
    modelId: 'mdl_1',
    versionNumber: 1,
    tag: 'instruct',
    lifecycleState: 'available' as const,
    visibility: 'private' as const,
    manifestUri: 'models/manifest.json',
    detectionResult: { family: 'qwen' as const, architecture: 'Qwen3ForCausalLM', parameterCount: 0.6, confidence: 'high' as const },
    lineageType: 'upload' as const,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
]

const CATALOG = {
  specs: [{ id: 'H20-96G', name: 'H20-96G', vramGb: 96 }],
  offerings: {},
  lastRefreshedAt: '2026-12-01T00:00:00.000Z',
}

const PLAN = {
  gpuType: 'H20-96G',
  gpuCount: 1,
  tensorParallelSize: 1,
  pipelineParallelSize: 1,
  runtimeConfig: { extra: { requireShelf: true } },
  costPreview: { hourlyCostCny: 32 },
  dedicatedProfile: {
    badge: 'dedicated' as const,
    id: 'dp_1',
    modelKey: 'qwen/qwen3.8-0.6b-instruct',
    revision: null,
    gpuType: null,
    engine: 'vllm' as const,
    requireShelf: true,
    dedicatedTier: 'dedicated-pro',
    verifiedSingleStreamTps: 128,
  },
  dedicated: {
    badge: 'dedicated' as const,
    dedicatedTier: 'dedicated-pro',
    verifiedSingleStreamTps: 128,
  },
}

const mounted: Array<() => void> = []

async function mountPanel() {
  const qc = makeQueryClient()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <OperatorMeteredDeployPanel models={MODELS} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await act(async () => root.render(tree))
  await flush()
  await flushTask()
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

function selectOption(select: HTMLSelectElement, value: string) {
  select.value = value
  select.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('OperatorMeteredDeployPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetOrg()
    seedOrg()
    vi.mocked(fetchMeteredEligibility).mockResolvedValue(true)
    vi.mocked(fetchModelVersions).mockResolvedValue(VERSIONS)
    vi.mocked(fetchGpuCatalog).mockResolvedValue(CATALOG)
    vi.mocked(computeSizingPlan).mockResolvedValue(PLAN)
  })

  afterEach(() => {
    for (const unmount of mounted.splice(0)) unmount()
    resetOrg()
  })

  it('stays hidden when meteredCreateAllowed is false', async () => {
    vi.mocked(fetchMeteredEligibility).mockResolvedValue(false)
    const container = await mountPanel()
    expect(container.textContent).toBe('')
  })

  it('computes sizing plan, inspects dedicatedProfile, toggles requireShelf, and submits metered deploy', async () => {
    vi.mocked(createMeteredDeployment).mockResolvedValue({
      id: 'dep_1',
      orgId: ORG.id,
      modelId: 'mdl_1',
      versionId: 'ver_1',
      name: 'metered-test',
      state: 'creating',
      coldStartEstimate: null,
      endpointUrl: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    } as never)
    vi.mocked(startDeployment).mockResolvedValue({ id: 'dep_1', name: 'metered-test', state: 'provisioning' } as never)

    const container = await mountPanel()
    const expandBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminMetered.expand'),
    )
    await act(async () => expandBtn?.click())
    await flush()

    await act(async () => selectOption(container.querySelector('#op-model') as HTMLSelectElement, 'mdl_1'))
    await flush()
    await flushTask()
    await act(async () => selectOption(container.querySelector('#op-version') as HTMLSelectElement, 'ver_1'))
    await flush()

    const planBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminMetered.actions.computePlan'),
    )
    await act(async () => planBtn?.click())
    await flush()
    await flushTask()

    expect(container.textContent).toContain('qwen/qwen3.8-0.6b-instruct')
    expect(container.textContent).toContain('dedicated-pro')
    const shelfBox = container.querySelector('#op-require-shelf') as HTMLInputElement
    expect(shelfBox.checked).toBe(true)

    await act(async () => shelfBox.click())
    expect(shelfBox.checked).toBe(false)
    await act(async () => shelfBox.click())
    expect(shelfBox.checked).toBe(true)

    const deployBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminMetered.actions.deployMetered'),
    )
    await act(async () => deployBtn?.click())
    await flush()
    await flushTask()

    expect(createMeteredDeployment).toHaveBeenCalledWith(
      ORG.id,
      expect.objectContaining({
        modelId: 'mdl_1',
        versionId: 'ver_1',
        plan: expect.objectContaining({
          runtimeConfig: expect.objectContaining({
            extra: expect.objectContaining({ requireShelf: true }),
          }),
        }),
      }),
    )
  })

  it('propagates a startDeployment failure to onError instead of toasting success', async () => {
    vi.mocked(createMeteredDeployment).mockResolvedValue({
      id: 'dep_1',
      orgId: ORG.id,
      modelId: 'mdl_1',
      versionId: 'ver_1',
      name: 'metered-test',
      state: 'creating',
      coldStartEstimate: null,
      endpointUrl: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    } as never)
    vi.mocked(startDeployment).mockRejectedValue(
      new ApiError({
        code: 'deployment-lifecycle.PROVISIONING_FAILED',
        message: 'Shelf-required deployment has no identifiable model artifacts',
        status: 409,
      }),
    )

    const container = await mountPanel()
    const expandBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminMetered.expand'),
    )
    await act(async () => expandBtn?.click())
    await flush()
    await act(async () => selectOption(container.querySelector('#op-model') as HTMLSelectElement, 'mdl_1'))
    await flush()
    await flushTask()
    await act(async () => selectOption(container.querySelector('#op-version') as HTMLSelectElement, 'ver_1'))
    await flush()

    const planBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminMetered.actions.computePlan'),
    )
    await act(async () => planBtn?.click())
    await flush()
    await flushTask()

    const deployBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminMetered.actions.deployMetered'),
    )
    await act(async () => deployBtn?.click())
    await flush()
    await flushTask()

    expect(createMeteredDeployment).toHaveBeenCalled()
    expect(startDeployment).toHaveBeenCalledWith(ORG.id, 'dep_1')
    expect(container.textContent).toContain('deployments.error.shelfRequiredFailed')
    const toastCalls = mocks.toast.mock.calls.map((c) => c[0] as { variant?: string })
    expect(toastCalls.some((c) => c.variant === 'success')).toBe(false)
    expect(toastCalls.some((c) => c.variant === 'error')).toBe(true)
  })

  it('surfaces Shelf-missing refusal clearly when POST /deployments refuses', async () => {
    vi.mocked(createMeteredDeployment).mockRejectedValue(
      new ApiError({
        code: 'deployment-lifecycle.PROVISIONING_FAILED',
        message: 'Shelf-required deployment has no identifiable model artifacts',
        status: 409,
      }),
    )

    const container = await mountPanel()
    const expandBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminMetered.expand'),
    )
    await act(async () => expandBtn?.click())
    await flush()
    await act(async () => selectOption(container.querySelector('#op-model') as HTMLSelectElement, 'mdl_1'))
    await flush()
    await flushTask()
    await act(async () => selectOption(container.querySelector('#op-version') as HTMLSelectElement, 'ver_1'))
    await flush()

    const planBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminMetered.actions.computePlan'),
    )
    await act(async () => planBtn?.click())
    await flush()
    await flushTask()

    const deployBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminMetered.actions.deployMetered'),
    )
    await act(async () => deployBtn?.click())
    await flush()
    await flushTask()

    expect(container.textContent).toContain('deployments.error.shelfRequiredFailed')
  })
})
