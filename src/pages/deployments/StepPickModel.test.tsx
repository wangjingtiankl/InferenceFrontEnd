import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg, ORG } from '@/test/testkit'
import type { Model } from '@/types/api'
import type { DeployWizard } from './useDeployWizard'
import { StepPickModel } from './StepPickModel'
import { fetchReservedOptions, quoteReservedEndpoint } from '@/lib/resources/reservedEndpoints'
import type * as reservedModule from '@/lib/resources/reservedEndpoints'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, opts?: Record<string, unknown>) => (opts?.price ? `${key}:${String(opts.price)}` : key),
    }),
  }
})

vi.mock('@/stores/locale', () => ({ useLocale: () => ({ locale: 'zh-CN' }) }))

vi.mock('@/lib/resources/reservedEndpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof reservedModule>()
  return {
    ...actual,
    fetchReservedOptions: vi.fn(),
    quoteReservedEndpoint: vi.fn(),
  }
})

const MODEL: Model = {
  id: 'model-1',
  orgId: ORG.id,
  name: 'Qwen2.5-0.5B-Instruct',
  defaultVersionId: 'version-1',
  lifecycleState: 'active',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

const MENU = {
  sellable: true,
  speeds: [
    { speedTps: 32, contexts: [{ contextLength: 4096, peakConcurrency: [2, 4] }] },
    { speedTps: 64, contexts: [{ contextLength: 8192, peakConcurrency: [4, 8] }] },
  ],
} as const

const QUOTE = {
  sellable: true,
  handle: 'quote-1',
  expiresAt: '2026-12-31T00:00:00.000Z',
  echo: { modelId: MODEL.id, versionId: MODEL.defaultVersionId, speedTps: 32, contextLength: 4096, peakConcurrency: 2 },
  tiers: [
    { duration: 'day', priceCents: 11232, availability: 'available' },
    { duration: 'week', priceCents: 61153, availability: 'available' },
  ],
  warnings: [],
  startupClass: 'hot',
  startupEstimate: null,
} as const

const mounted: Array<() => void> = []

function wizard(): DeployWizard {
  return {
    setStep: vi.fn(),
    modelId: '',
    setModelId: vi.fn(),
    setVersionId: vi.fn(),
    modelsQ: { isLoading: false, isError: false, error: null, refetch: vi.fn() },
    models: [MODEL],
    selectedModel: null,
    canShowStep2: false,
    handleModelSelect: vi.fn(),
    expertMode: false,
  } as unknown as DeployWizard
}

async function mount(wOverrides: Partial<DeployWizard> = {}) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter>
        <StepPickModel w={{ ...wizard(), ...wOverrides }} />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await act(async () => root.render(tree))
  await flush()
  await flushTask()
  mounted.push(() => act(() => {
    root.unmount()
    container.remove()
  }))
  return container
}

beforeEach(() => {
  vi.clearAllMocks()
  resetOrg()
  seedOrg()
  vi.mocked(fetchReservedOptions).mockResolvedValue(MENU as never)
  vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
})

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
  resetOrg()
})

describe('StepPickModel', () => {
  it('uses native radios and keeps the copy button outside the label', async () => {
    const container = await mount()

    expect(container.querySelectorAll('input[type="radio"]')).toHaveLength(1)
    expect(container.querySelector('[role="radio"]')).toBeNull()
    expect(container.querySelector('label button')).toBeNull()
    expect(container.querySelector('input[type="radio"] + label')).not.toBeNull()
  })

  it('quotes the default version at the lowest declaration and shows the day price', async () => {
    const container = await mount()

    expect(fetchReservedOptions).toHaveBeenCalledWith(ORG.id, { modelId: MODEL.id, versionId: MODEL.defaultVersionId })
    expect(quoteReservedEndpoint).toHaveBeenCalledWith(ORG.id, {
      modelId: MODEL.id,
      versionId: MODEL.defaultVersionId,
      speedTps: 32,
      contextLength: 4096,
      peakConcurrency: 2,
    })
    expect(container.textContent).toContain('deployments.pickModel.priceFromDay')
    expect(container.textContent).toContain('¥112.32')
  })

  it('shows a localized lifecycle label on the model card, not the raw state', async () => {
    const container = await mount()

    const badge = Array.from(container.querySelectorAll('span')).find((s) => s.textContent === 'state.model.active')
    expect(badge).toBeDefined()
    expect(Array.from(container.querySelectorAll('span')).some((s) => s.textContent === 'active')).toBe(false)
  })

  it('keeps a model selectable when its default version is not sellable so a named version can be quoted', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue({ ...QUOTE, sellable: false, tiers: [] } as never)
    const container = await mount()

    expect(container.textContent).toContain('deployments.pickModel.priceUnavailable')
    const radio = container.querySelector<HTMLInputElement>('input[type="radio"]')
    expect(radio?.disabled).toBe(false)
    expect(container.querySelector('label')?.getAttribute('aria-disabled')).toBeNull()
  })

  it('marks a failed price check as unknown with a re-quote action, not as unquotable', async () => {
    vi.mocked(quoteReservedEndpoint).mockRejectedValue(new Error('boom'))
    const container = await mount()

    expect(container.textContent).toContain('deployments.pickModel.priceCheckFailed')
    expect(container.textContent).not.toContain('deployments.pickModel.priceUnavailable')
    const retry = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('deployments.pickModel.priceRetry'))
    expect(retry).toBeTruthy()
    const radio = container.querySelector<HTMLInputElement>('input[type="radio"]')
    expect(radio?.disabled).toBe(false)
  })

  it('hides the expert paste-ID block in guided mode and shows it in expert mode', async () => {
    const guided = await mount()
    expect(guided.querySelector('details')).toBeNull()
    expect(guided.textContent).not.toContain('deployments.pickModel.expert')

    const expert = await mount({ expertMode: true } as Partial<DeployWizard>)
    expect(expert.querySelector('details')).not.toBeNull()
    expect(expert.textContent).toContain('deployments.pickModel.expert')
  })

  it('shows the dedicated badge pill when the quote carries dedicated summary', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue({
      ...QUOTE,
      dedicated: {
        badge: 'dedicated',
        dedicatedTier: 'dedicated-pro',
      },
    } as never)
    const container = await mount()
    expect(container.textContent).toContain('dedicated.badge')
    expect(container.textContent).toContain('dedicated-pro')
  })
})
