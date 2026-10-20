// StepReservedDeclaration — the declaration step of the RESERVED path
// (ADR-0052). The buyer declares four usage numbers; the platform answers
// with the tiers it will sell. A refusal is a BODY, not an error: the panel
// renders the named reason and the one-click counterfactuals, and adopting a
// counterfactual replaces the WHOLE declaration and re-quotes — it is never a
// client-side transform of the typed numbers.
//
// i18n echoes keys, so the assertions target i18n keys and the raw promise
// string, not locale copy.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, makeQueryClient, seedOrg, resetOrg, ORG, flush } from '@/test/testkit'
import { useDeployWizard } from './useDeployWizard'
import type { DeployWizard } from './useDeployWizard'
import { StepReservedDeclaration } from './StepReservedDeclaration'
import { quoteReservedEndpoint } from '@/lib/resources/reservedEndpoints'
import type * as modelsModule from '@/lib/resources/models'
import type * as deploymentsModule from '@/lib/resources/deployments'
import type * as reservedModule from '@/lib/resources/reservedEndpoints'
import type * as reactI18next from 'react-i18next'

// Partial mock — stores/locale pulls the real initReactI18next, so the i18n
// instance still initializes; only the hook is stubbed to echo keys.
vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof reactI18next>()
  return { ...actual, useTranslation: () => ({ t: (k: string) => k }) }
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
  return { ...actual, purchaseReservedDeployment: vi.fn(), quoteReservedEndpoint: vi.fn() }
})

/** A sellable quote: the promise the platform priced (`echo`) and the four
 *  tiers. */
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

/** A refusal: the named reason plus the counterfactual that would sell. */
const REFUSAL = {
  sellable: false,
  reasons: [{ code: 'over_limit', detail: 'beyond the sellable range' }],
  alternatives: [
    {
      kind: 'lower_speed',
      params: { modelId: 'm1', versionId: 'v1', speedTps: 64, contextLength: 8192, peakConcurrency: 8 },
    },
  ],
} as const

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
  await flush()
  act(() => {
    hook.result.current.handleModelSelect('m1')
    hook.result.current.handleVersionSelect('v1')
  })
  return hook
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

describe('StepReservedDeclaration — the reserved declaration step', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    resetOrg()
    seedOrg()
  })

  it("shows the quote's echo — the platform's normalized rungs are the promise", async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
    const hook = await setupWizard()
    await act(async () => {
      await hook.result.current.handleReservedQuote()
    })

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('128 tok/s · 8192 ctx · 8×')
    // The raw input is not the promise — the ladder rung is.
    expect(text).not.toContain('64 tok/s')
    step.unmount()
  })

  it('an unsellable quote renders the named reason and the one-click counterfactuals', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(REFUSAL as never)
    const hook = await setupWizard()
    await act(async () => {
      await hook.result.current.handleReservedQuote()
    })

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.reserved.refusal.over_limit')
    expect(text).toContain('deployments.reserved.refusalHint.over_limit')
    expect(text).toContain('deployments.reserved.alternativesTitle')
    expect(text).toContain('deployments.reserved.alternative.lower_speed')
    // A refusal promises nothing: no promise block, only the counterfactuals
    // (whose own numbers are the buyer's counterfactual, not a promise).
    expect(text).not.toContain('deployments.reserved.promiseLabel')
    expect(text).toContain('64 tok/s · 8192 ctx · 8×')
    step.unmount()
  })

  it('adopting a counterfactual re-quotes with its params and shows the new promise', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValueOnce(REFUSAL as never).mockResolvedValueOnce({
      ...QUOTE,
      echo: { modelId: 'm1', versionId: 'v1', speedTps: 64, contextLength: 8192, peakConcurrency: 8 },
    } as never)
    const hook = await setupWizard()
    await act(async () => {
      await hook.result.current.handleReservedQuote()
    })

    const step = mountStep(hook.result.current)
    const adopt = findButton(step.container, 'deployments.reserved.alternative.lower_speed')
    expect(adopt).toBeDefined()
    await act(async () => {
      adopt?.click()
    })
    await flush()

    // The counterfactual replaced the whole declaration — it is re-sent as-is.
    expect(quoteReservedEndpoint).toHaveBeenLastCalledWith(ORG.id, REFUSAL.alternatives[0].params)
    step.rerender(hook.result.current)
    expect(step.container.textContent ?? '').toContain('64 tok/s · 8192 ctx · 8×')
    step.unmount()
  })
})
