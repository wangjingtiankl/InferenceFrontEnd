import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, makeQueryClient, seedOrg, resetOrg, ORG, flush, flushTask } from '@/test/testkit'
import { useDeployWizard } from './useDeployWizard'
import type { DeployWizard } from './useDeployWizard'
import { StepReservedDeclaration } from './StepReservedDeclaration'
import { StepPickVersion } from './StepPickVersion'
import { fetchReservedOptions, quoteReservedEndpoint } from '@/lib/resources/reservedEndpoints'
import { fetchModels, fetchModelVersions } from '@/lib/resources/models'
import type * as modelsModule from '@/lib/resources/models'
import type * as deploymentsModule from '@/lib/resources/deployments'
import type * as reservedModule from '@/lib/resources/reservedEndpoints'
import type * as reactI18next from 'react-i18next'

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof reactI18next>()
  return { ...actual, useTranslation: () => ({ t: (k: string) => `«${k}»` }) }
})

const mocks = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof modelsModule>()
  return { ...actual, fetchModels: vi.fn(async () => ({ models: [], total: 0 })), fetchModelVersions: vi.fn(async () => []), fetchModelVersion: vi.fn(async () => null) }
})
vi.mock('@/lib/resources/deployments', async (importOriginal) => {
  const actual = await importOriginal<typeof deploymentsModule>()
  return { ...actual, fetchDeployments: vi.fn(async () => ({ deployments: [], total: 0 })), startDeployment: vi.fn() }
})
vi.mock('@/lib/resources/reservedEndpoints', async (importOriginal) => {
  const actual = await importOriginal<typeof reservedModule>()
  return { ...actual, purchaseReservedDeployment: vi.fn(), quoteReservedEndpoint: vi.fn(), fetchReservedOptions: vi.fn() }
})

const MENU = {
  sellable: true,
  speeds: [
    { speedTps: 32, contexts: [{ contextLength: 4096, peakConcurrency: [2, 4] }] },
    { speedTps: 64, contexts: [{ contextLength: 8192, peakConcurrency: [4, 8] }] },
    { speedTps: 128, contexts: [{ contextLength: 8192, peakConcurrency: [8, 16] }] },
  ],
} as const

const QUOTE = {
  sellable: true,
  handle: 'quote-handle-1',
  expiresAt: new Date(Date.now() + 1_800_000).toISOString(),
  echo: { modelId: 'm1', versionId: 'v1', speedTps: 64, contextLength: 8192, peakConcurrency: 8 },
  tiers: [
    { duration: 'day', priceCents: 77_760, availability: 'available' },
    { duration: 'week', priceCents: 121_190, availability: 'available' },
    { duration: 'month', priceCents: 215_256, availability: 'available' },
    { duration: 'quarter', priceCents: 476_832, availability: 'available' },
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
} as const

const SPEECH_MENU = {
  sellable: true,
  speeds: [
    { speedRtf: 1, peakConcurrency: [1, 2, 4] },
    { speedRtf: 2, peakConcurrency: [2, 4] },
  ],
} as const

const SPEECH_QUOTE = {
  sellable: true,
  handle: 'quote-handle-2',
  expiresAt: new Date(Date.now() + 1_800_000).toISOString(),
  echo: { modelId: 'm1', versionId: 'v1', speedRtf: 1, peakConcurrency: 1 },
  tiers: [
    { duration: 'day', priceCents: 7_600, availability: 'available' },
    { duration: 'week', priceCents: 10_600, availability: 'available' },
    { duration: 'month', priceCents: 17_400, availability: 'available' },
    { duration: 'quarter', priceCents: 34_900, availability: 'available' },
  ],
  warnings: [],
  startupClass: 'cold',
  startupEstimate: null,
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

const mountedHooks: Array<{ unmount: () => void }> = []

async function setupWizard() {
  const qc = makeQueryClient()
  const hook = renderHook(
    () => useDeployWizard(),
    (node: ReactElement) => (
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/deployments']}>{node}</MemoryRouter>
      </QueryClientProvider>
    ),
  )
  mountedHooks.push(hook)
  await flush()
  act(() => {
    hook.result.current.handleModelSelect('m1')
    hook.result.current.handleVersionSelect('v1')
  })
  await flush()
  await flushTask()
  return hook
}

function mountPickVersion(w: DeployWizard) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<StepPickVersion w={w} />)
  })
  return {
    container,
    unmount: () =>
      act(() => {
        root.unmount()
        container.remove()
      }),
  }
}

function mountStep(w: DeployWizard) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<StepReservedDeclaration w={w} />)
  })
  return {
    container,
    rerender: (next: DeployWizard) =>
      act(() => {
        root.render(<StepReservedDeclaration w={next} />)
      }),
    unmount: () =>
      act(() => {
        root.unmount()
        container.remove()
      }),
  }
}

function findButton(container: HTMLElement, needle: string): HTMLButtonElement | undefined {
  return Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes(needle))
}

function optionsOf(container: HTMLElement, id: string): string[] {
  const select = container.querySelector(`#${id}`) as HTMLSelectElement | null
  if (!select) return []
  return Array.from(select.options).map((option) => option.value)
}

function optionLabelsOf(container: HTMLElement, id: string): string[] {
  const select = container.querySelector(`#${id}`) as HTMLSelectElement | null
  if (!select) return []
  return Array.from(select.options).map((option) => option.textContent ?? '')
}

function pick(container: HTMLElement, id: string, value: string) {
  const select = container.querySelector(`#${id}`) as HTMLSelectElement | null
  if (!select) throw new Error(`no select #${id}`)
  select.value = value
  select.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('StepReservedDeclaration — the reserved declaration step', () => {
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

  it('offers exactly the rungs the platform published — the console invents none', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    expect(optionsOf(step.container, 'res-speed')).toEqual(['32', '64', '128'])
    expect(optionsOf(step.container, 'res-context')).toEqual(['4096'])
    expect(optionLabelsOf(step.container, 'res-context')).toEqual(['4K'])
    expect(optionsOf(step.container, 'res-concurrency')).toEqual(['2', '4'])
    step.unmount()
  })

  it('narrowing the speed narrows what the concurrency may be', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    act(() => {
      pick(step.container, 'res-speed', '128')
    })
    await flush()
    await flushTask()
    step.rerender(hook.result.current)

    expect(optionsOf(step.container, 'res-concurrency')).toEqual(['8', '16'])
    expect(optionsOf(step.container, 'res-context')).toEqual(['8192'])
    expect(optionLabelsOf(step.container, 'res-context')).toEqual(['8K'])
    expect(hook.result.current.reservedConcurrency).toBe(8)
    step.unmount()
  })

  it("shows the quote's echo — the platform's normalized rungs are the promise", async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('64 tok/s · 8192 ctx · 8×')
    const next = findButton(step.container, 'deployments.reserved.next')
    expect(next).toBeTruthy()
    expect(next?.disabled).toBe(false)
    step.unmount()
  })

  it('shows the measured first-load window and never invents a ready time (gh #76)', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.reserved.startup.title')
    expect(text).toContain('deployments.reserved.startup.class.cold')
    expect(text).toContain('deployments.reserved.startup.interval')
    expect(text).not.toContain('deployments.reserved.startup.noEta')
    expect(text).not.toContain('deployments.reserved.startup.percentile')
    step.unmount()
  })

  it('shows a hot class with the P90 branch when the band is above the floor (gh #76)', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue({
      ...QUOTE,
      startupClass: 'hot',
      startupEstimate: {
        samples: 24,
        p90Ms: 285_000,
        observedMinMs: 279_000,
        observedMaxMs: 342_050,
        provenance: 'derived',
      },
    } as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.reserved.startup.class.hot')
    expect(text).toContain('deployments.reserved.startup.percentile')
    expect(text).not.toContain('deployments.reserved.startup.interval')
    expect(text).not.toContain('deployments.reserved.startup.noEta')
    step.unmount()
  })

  it('says the band has no samples instead of falling back to a console number (gh #76)', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue({
      ...QUOTE,
      startupEstimate: null,
    } as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.reserved.startup.class.cold')
    expect(text).toContain('deployments.reserved.startup.noSamples')
    expect(text).not.toContain('deployments.reserved.startup.percentile')
    expect(text).not.toContain('deployments.reserved.startup.interval')
    step.unmount()
  })

  it('an unsellable quote renders the named reason and the one-click counterfactuals', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(REFUSAL as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.reserved.refusal.over_limit')
    expect(text).toContain('deployments.reserved.refusalHint.over_limit')
    expect(text).not.toContain('beyond the sellable range')
    expect(text).toContain('deployments.reserved.refusalBackToVersions')
    expect(text).toContain('deployments.reserved.alternativesTitle')
    expect(text).toContain('deployments.reserved.alternative.lower_speed')
    expect(text).not.toContain('deployments.reserved.promiseLabel')
    expect(text).toContain('32 tok/s · 4096 ctx · 4×')
    expect(findButton(step.container, 'deployments.reserved.next')).toBeUndefined()
    expect(findButton(step.container, 'deployments.reserved.alternative.lower_speed')).toBeTruthy()
    step.unmount()
  })

  it('a capacity refusal does not ask the buyer to shrink the declaration (gh #74)', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue({
      sellable: false,
      reasons: [
        {
          code: 'over_limit',
          detail: 'the platform has no deliverable capacity for this configuration right now',
        },
      ],
      alternatives: [],
    } as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.reserved.refusal.no_capacity')
    expect(text).toContain('deployments.reserved.refusalHint.no_capacity')
    expect(text).not.toContain('deployments.reserved.refusal.over_limit')
    expect(text).not.toContain('deployments.reserved.refusalHint.over_limit')
    expect(text).not.toContain('deployments.reserved.alternativesTitle')
    expect(text).not.toContain('no deliverable capacity')
    step.unmount()
  })

  it('a cold-start-budget refusal renders its own verdict, not the wait-later one (gh #296)', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue({
      sellable: false,
      reasons: [
        {
          code: 'cold_start_over_budget',
          detail: 'the measured ready window is over the committed cold-start budget',
        },
      ],
      alternatives: [],
    } as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.reserved.refusal.cold_start_over_budget')
    expect(text).toContain('deployments.reserved.refusalHint.cold_start_over_budget')
    expect(text).not.toContain('deployments.reserved.refusalHint.no_capacity')
    expect(text).not.toContain('deployments.reserved.refusalHint.over_limit')
    expect(text).not.toContain('deployments.reserved.alternativesTitle')
    expect(text).not.toContain('over the committed cold-start budget')
    step.unmount()
  })

  it("an empty menu quotes nothing and renders the platform's own refusal packet", async () => {
    vi.mocked(fetchReservedOptions).mockResolvedValue({
      sellable: false,
      speeds: [],
      reasons: [{ code: 'no_measurement', detail: 'nothing has been measured' }],
      alternatives: [
        {
          kind: 'other_version',
          params: { modelId: 'm1', versionId: 'v2', speedTps: 64, contextLength: 8192, peakConcurrency: 8 },
        },
      ],
    } as never)
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
    const hook = await setupWizard()

    expect(quoteReservedEndpoint).not.toHaveBeenCalled()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.reserved.refusal.no_measurement')
    expect(text).toContain('deployments.pickVersion.unmeasuredNotice')
    expect(text).not.toContain('nothing has been measured')
    expect(text).not.toContain('Nothing has been measured')
    expect(text).toContain('deployments.reserved.alternative.other_version')
    expect(text).toContain('deployments.reserved.alternativeVersion')
    expect(text).toContain('deployments.reserved.refusalBackToVersions')
    expect(optionsOf(step.container, 'res-speed')).toEqual([])
    step.unmount()
  })

  it('a SPEECH menu draws RTF × concurrency and NO context axis (ADR-0563)', async () => {
    vi.mocked(fetchReservedOptions).mockResolvedValue(SPEECH_MENU as never)
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(SPEECH_QUOTE as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    expect(hook.result.current.reservedArm).toBe('speech')
    expect(optionsOf(step.container, 'res-speed-rtf')).toEqual(['1', '2'])
    expect(optionsOf(step.container, 'res-concurrency')).toEqual(['1', '2', '4'])
    expect(step.container.querySelector('#res-context')).toBeNull()
    expect(quoteReservedEndpoint).toHaveBeenLastCalledWith(ORG.id, {
      modelId: 'm1',
      versionId: 'v1',
      speedRtf: 1,
      peakConcurrency: 1,
    })
    expect(step.container.textContent ?? '').toContain('1× RTF · 1×')
    step.unmount()
  })

  it('moving the speech RTF re-narrows the concurrency rungs', async () => {
    vi.mocked(fetchReservedOptions).mockResolvedValue(SPEECH_MENU as never)
    vi.mocked(quoteReservedEndpoint).mockResolvedValue({
      ...SPEECH_QUOTE,
      echo: { modelId: 'm1', versionId: 'v1', speedRtf: 2, peakConcurrency: 2 },
    } as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    act(() => {
      pick(step.container, 'res-speed-rtf', '2')
    })
    await flush()
    await flushTask()
    step.rerender(hook.result.current)

    expect(optionsOf(step.container, 'res-concurrency')).toEqual(['2', '4'])
    expect(hook.result.current.reservedConcurrency).toBe(2)
    expect(quoteReservedEndpoint).toHaveBeenLastCalledWith(ORG.id, {
      modelId: 'm1',
      versionId: 'v1',
      speedRtf: 2,
      peakConcurrency: 2,
    })
    step.unmount()
  })

  it('adopting a counterfactual re-quotes with its params and shows the new promise', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValueOnce(REFUSAL as never).mockResolvedValueOnce({
      ...QUOTE,
      echo: { modelId: 'm1', versionId: 'v1', speedTps: 32, contextLength: 4096, peakConcurrency: 4 },
    } as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const adopt = findButton(step.container, 'deployments.reserved.alternative.lower_speed')
    expect(adopt).toBeDefined()
    act(() => {
      adopt?.click()
    })
    await flush()
    await flushTask()

    expect(quoteReservedEndpoint).toHaveBeenLastCalledWith(ORG.id, REFUSAL.alternatives[0].params)
    step.rerender(hook.result.current)
    expect(step.container.textContent ?? '').toContain('32 tok/s · 4096 ctx · 4×')
    step.unmount()
  })

  it('renders the dedicated badge and verified metrics without leaking machine facts', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue({
      ...QUOTE,
      dedicated: {
        badge: 'dedicated',
        dedicatedTier: 'dedicated-pro',
        verifiedSingleStreamTps: 128,
        verifiedTtftMs: 185,
        verifiedContextTokens: 32768,
        verifiedConcurrency: 16,
        notes: 'Verified low-latency SLA',
      },
    } as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('dedicated.badge')
    expect(text).toContain('dedicated-pro')
    expect(text).toContain('128 tok/s')
    expect(text).toContain('185 ms')
    expect(text).toContain('32,768 tokens')
    expect(text).toContain('16×')
    expect(text).not.toContain('Verified low-latency SLA')
    expect(text).not.toContain('H20-96G')
    expect(text).not.toContain('A100-80G')
    step.unmount()
  })

  it('names the other-version alternative readably and never shows the raw refusal detail', async () => {
    vi.mocked(fetchModels).mockResolvedValue({
      models: [{ id: 'm1', name: 'Demo Model', defaultVersionId: 'v1' }],
      total: 1,
    } as never)
    vi.mocked(fetchModelVersions).mockResolvedValue([
      { id: 'v1', modelId: 'm1', lifecycleState: 'available', versionNumber: 1, tag: 'base' },
      { id: 'v2', modelId: 'm1', lifecycleState: 'available', versionNumber: 2, tag: 'lora-ft' },
    ] as never)
    vi.mocked(fetchReservedOptions).mockResolvedValue({
      sellable: false,
      speeds: [],
      reasons: [{ code: 'no_measurement', detail: 'Nothing has been measured for version v1 (available) SECRETDETAIL' }],
      alternatives: [
        { kind: 'other_version', params: { modelId: 'm1', versionId: 'v2', speedTps: 64, contextLength: 8192, peakConcurrency: 8 } },
      ],
    } as never)
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
    const hook = await setupWizard()
    await flush()
    await flushTask()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('Demo Model · #1 · base')
    expect(text).toContain('deployments.pickVersion.unmeasuredNotice')
    expect(text).toContain('Demo Model · #2 · lora-ft')
    expect(text).not.toContain('SECRETDETAIL')
    expect(text).not.toContain('Nothing has been measured')
    step.unmount()
    vi.mocked(fetchModels).mockResolvedValue({ models: [], total: 0 } as never)
    vi.mocked(fetchModelVersions).mockResolvedValue([] as never)
  })

  it('shows the unmeasured notice at version selection, in place, with the readable version name', async () => {
    vi.mocked(fetchModels).mockResolvedValue({
      models: [{ id: 'm1', name: 'Demo Model', defaultVersionId: 'v1' }],
      total: 1,
    } as never)
    vi.mocked(fetchModelVersions).mockResolvedValue([
      { id: 'v1', modelId: 'm1', lifecycleState: 'available', versionNumber: 1, tag: 'base' },
      { id: 'v2', modelId: 'm1', lifecycleState: 'available', versionNumber: 2, tag: 'lora-ft' },
    ] as never)
    vi.mocked(fetchReservedOptions).mockResolvedValue({
      sellable: false,
      speeds: [],
      reasons: [{ code: 'no_measurement', detail: 'Nothing has been measured for version v1 SECRETDETAIL' }],
      alternatives: [],
    } as never)
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
    const hook = await setupWizard()
    await flush()
    await flushTask()

    const step = mountPickVersion(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.pickVersion.unmeasuredNotice')
    expect(text).toContain('Demo Model · #1 · base')
    expect(text).not.toContain('SECRETDETAIL')
    step.unmount()
    vi.mocked(fetchModels).mockResolvedValue({ models: [], total: 0 } as never)
    vi.mocked(fetchModelVersions).mockResolvedValue([] as never)
  })

  it('marks a failed version quote check as unknown with a re-quote action at version selection', async () => {
    vi.mocked(fetchReservedOptions).mockRejectedValue(new Error('boom SECRETDETAIL'))
    const hook = await setupWizard()
    await flush()
    await flushTask()

    const step = mountPickVersion(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.pickVersion.checkFailedNotice')
    expect(text).not.toContain('SECRETDETAIL')
    const before = vi.mocked(fetchReservedOptions).mock.calls.length
    const retry = findButton(step.container, 'deployments.pickModel.priceRetry')
    expect(retry).toBeTruthy()
    await act(async () => {
      retry?.click()
    })
    await flush()
    await flushTask()
    expect(vi.mocked(fetchReservedOptions).mock.calls.length).toBeGreaterThan(before)
    step.unmount()
    vi.mocked(fetchReservedOptions).mockReset()
  })
})
