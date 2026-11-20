// StepReservedDeclaration — the declaration step of the RESERVED path
// (ADR-0052). The buyer declares three usage numbers; the platform answers
// with the tiers it will sell. A refusal is a BODY, not an error: the panel
// renders the named reason and the one-click counterfactuals, and adopting a
// counterfactual replaces the WHOLE declaration and re-quotes — it is never a
// client-side transform of the typed numbers.
//
// ADR-0052 §#51: the three lists come from the PLATFORM (the menu), and the
// menu is a MATRIX — the concurrency a version can carry depends on the speed
// and on the context. The quote is LIVE: it re-solves on every change of the
// declaration, so the panel never asks for a price and never holds a stale
// one.
//
// i18n echoes keys, so the assertions target i18n keys and the raw promise
// string, not locale copy.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, makeQueryClient, seedOrg, resetOrg, ORG, flush, flushTask } from '@/test/testkit'
import { ApiError } from '@/lib/api'
import { useDeployWizard } from './useDeployWizard'
import type { DeployWizard } from './useDeployWizard'
import { StepReservedDeclaration } from './StepReservedDeclaration'
import { fetchReservedOptions, quoteReservedEndpoint } from '@/lib/resources/reservedEndpoints'
import type * as modelsModule from '@/lib/resources/models'
import type * as deploymentsModule from '@/lib/resources/deployments'
import type * as reservedModule from '@/lib/resources/reservedEndpoints'
import type * as reactI18next from 'react-i18next'

// Partial mock — stores/locale pulls the real initReactI18next, so the i18n
// instance still initializes; only the hook is stubbed to echo keys. The «»
// wrapper keeps the key readable while telling `explainError`'s `tr()` that
// the key RESOLVED (a bare key echo means "missing" and degrades to fallback).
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

/** The MENU (ADR-0052 §#51) — what the platform can back for this version.
 *  The concurrency depends on the speed AND on the context: 64 tok/s carries
 *  8192 ctx with 4 or 8 streams, 128 tok/s carries the same context with 8
 *  or 16. */
const MENU = {
  sellable: true,
  speeds: [
    { speedTps: 32, contexts: [{ contextLength: 4096, peakConcurrency: [2, 4] }] },
    { speedTps: 64, contexts: [{ contextLength: 8192, peakConcurrency: [4, 8] }] },
    { speedTps: 128, contexts: [{ contextLength: 8192, peakConcurrency: [8, 16] }] },
  ],
} as const

/** A sellable quote: the promise the platform priced (`echo`) and the four
 *  tiers. */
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

/** A SPEECH menu (ADR-0084): RTF rungs and the concurrency each reaches.
 *  No `contexts` anywhere — its absence is the wire's arm discriminant. */
const SPEECH_MENU = {
  sellable: true,
  speeds: [
    { speedRtf: 1, peakConcurrency: [1, 2, 4] },
    { speedRtf: 2, peakConcurrency: [2, 4] },
  ],
} as const

/** A speech quote: the promise is (RTF, streams) — no context axis. */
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

/** A refusal: the named reason plus the counterfactual that would sell. */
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

/** The hooks mounted by the tests — unmounted after each one, so a hook
 *  never outlives the test that mounted it. */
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
  // A MOUNTED hook keeps quoting: it holds the menu query and re-quotes on
  // every change of the declaration. A hook left mounted after a test would
  // keep calling the shared mocks during the NEXT test, so the call counts
  // would belong to two tests at once. Every hook is unmounted after its
  // test.
  mountedHooks.push(hook)
  await flush()
  act(() => {
    hook.result.current.handleModelSelect('m1')
    hook.result.current.handleVersionSelect('v1')
  })
  // The menu lands and the quote follows it (§#51).
  await flush()
  await flushTask()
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

function optionsOf(container: HTMLElement, id: string): string[] {
  const select = container.querySelector(`#${id}`) as HTMLSelectElement | null
  if (!select) return []
  return Array.from(select.options).map((option) => option.value)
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
    // The three lists are the menu's, and the menu is a matrix: the context
    // list belongs to the selected speed, the concurrency list to the
    // selected speed AND context.
    expect(optionsOf(step.container, 'res-speed')).toEqual(['32', '64', '128'])
    expect(optionsOf(step.container, 'res-context')).toEqual(['8192'])
    expect(optionsOf(step.container, 'res-concurrency')).toEqual(['4', '8'])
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

    // 128 tok/s publishes 8 and 16 streams at 8192 ctx — 4 is not on offer
    // there, and the declaration follows the menu.
    expect(optionsOf(step.container, 'res-concurrency')).toEqual(['8', '16'])
    expect(hook.result.current.reservedConcurrency).toBe(8)
    step.unmount()
  })

  it("shows the quote's echo — the platform's normalized rungs are the promise", async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('64 tok/s · 8192 ctx · 8×')
    step.unmount()
  })

  it('shows the measured first-load window and never invents a ready time (gh #76)', async () => {
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(QUOTE as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.reserved.startup.title')
    expect(text).toContain('deployments.reserved.startup.class.cold')
    // Below the sample floor: the observed interval, no percentile, no ETA.
    expect(text).toContain('deployments.reserved.startup.interval')
    expect(text).toContain('deployments.reserved.startup.noEta')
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
    // 平台自己的细判上屏（`refusal.detail`）：wire 上拒绝只有两个 code，「为什么」在
    // detail 里 —— 控制台不另编一句理由（没测 vs 算不出来是两种拒绝）。
    expect(text).toContain('beyond the sellable range')
    expect(text).toContain('deployments.reserved.alternativesTitle')
    expect(text).toContain('deployments.reserved.alternative.lower_speed')
    // A refusal promises nothing: no promise block, only the counterfactuals
    // (whose own numbers are the buyer's counterfactual, not a promise).
    expect(text).not.toContain('deployments.reserved.promiseLabel')
    expect(text).toContain('32 tok/s · 4096 ctx · 4×')
    step.unmount()
  })

  it('a capacity refusal does not ask the buyer to shrink the declaration (gh #74)', async () => {
    // The wire sends the capacity refusal under `over_limit`, so the code alone
    // would render the over-limit badge and the "lower the speed, context or
    // concurrency" advice — advice that cannot work against a sold-out band.
    // The detail is the marker: the declaration was fine, the platform was full.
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
    // No counterfactual answers a full platform: no alternatives table at all.
    expect(text).not.toContain('deployments.reserved.alternativesTitle')
    // The platform's own sentence still reaches the screen.
    expect(text).toContain('no deliverable capacity')
    step.unmount()
  })

  it('a cold-start-budget refusal renders its own verdict, not the wait-later one (gh #296)', async () => {
    // The fourth code (ADR-0088) shares the capacity AXIS with no_capacity, so the
    // tempting fold is the "no deliverable capacity right now, please try again
    // later" copy — and that is the wrong remedy. Here the room exists and the
    // declaration is fine; the platform's own measured window sits over the
    // committed cold-start budget, so waiting changes nothing. The console renders
    // the platform's verdict and the platform's detail, and invents no advice.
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
    // Neither of the other two verdicts' copy leaks in.
    expect(text).not.toContain('deployments.reserved.refusalHint.no_capacity')
    expect(text).not.toContain('deployments.reserved.refusalHint.over_limit')
    // A capacity-axis refusal offers no counterfactual.
    expect(text).not.toContain('deployments.reserved.alternativesTitle')
    // The platform's own sentence still reaches the screen.
    expect(text).toContain('over the committed cold-start budget')
    step.unmount()
  })

  it('an out-of-scope model renders the licence/delivery route, not the raw wire leaf (gh #75)', async () => {
    // A 40B+ model is a PRODUCT boundary (ADR-0069); the class above it is
    // served through the licence/delivery line (ADR-0070). The refusal cannot
    // stop at "pick a smaller model" — it must name the platform's own route.
    vi.mocked(fetchReservedOptions).mockRejectedValue(
      new ApiError({
        code: 'deployment-lifecycle.RESERVED_MODEL_OUT_OF_SCOPE',
        message: "model version v1 has 72.7B parameters, above the platform's serving scope of 40B (ADR-0069)",
        status: 422,
      }),
    )
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.error.modelOutOfScope')
    expect(text).not.toContain('deployment-lifecycle.RESERVED_MODEL_OUT_OF_SCOPE')
    step.unmount()
  })

  it("an empty menu quotes nothing and renders the platform's own refusal packet", async () => {
    // An empty menu is the platform's refusal rendered on the MENU face
    // (ADR-0052 §#60): there is no rung to declare, so there is nothing to
    // quote — and the packet the platform hands over is what the console
    // draws.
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

    // No declaration, no quote: the platform published no rung.
    expect(quoteReservedEndpoint).not.toHaveBeenCalled()

    const step = mountStep(hook.result.current)
    const text = step.container.textContent ?? ''
    expect(text).toContain('deployments.reserved.refusal.no_measurement')
    expect(text).toContain('deployments.reserved.refusalHint.no_measurement')
    // 空菜单那张脸也是平台自己的拒绝包 —— 细判同样上屏。
    expect(text).toContain('nothing has been measured')
    expect(text).toContain('deployments.reserved.alternative.other_version')
    // The rungs are the platform's — an empty menu publishes none.
    expect(optionsOf(step.container, 'res-speed')).toEqual([])
    step.unmount()
  })

  it('a SPEECH menu draws RTF × concurrency and NO context axis (ADR-0084)', async () => {
    vi.mocked(fetchReservedOptions).mockResolvedValue(SPEECH_MENU as never)
    vi.mocked(quoteReservedEndpoint).mockResolvedValue(SPEECH_QUOTE as never)
    const hook = await setupWizard()

    const step = mountStep(hook.result.current)
    // The arm is the menu's wire shape — never a request field.
    expect(hook.result.current.reservedArm).toBe('speech')
    expect(optionsOf(step.container, 'res-speed-rtf')).toEqual(['1', '2'])
    expect(optionsOf(step.container, 'res-concurrency')).toEqual(['1', '2', '4'])
    // A speech declaration has no context: the select does not exist.
    expect(step.container.querySelector('#res-context')).toBeNull()
    // The declaration sent is the speech shape — no speedTps/contextLength.
    expect(quoteReservedEndpoint).toHaveBeenLastCalledWith(ORG.id, {
      modelId: 'm1',
      versionId: 'v1',
      speedRtf: 1,
      peakConcurrency: 1,
    })
    // The promise is printed in the arm's own units.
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

    // 2× RTF does not reach 1 stream: the list narrows and the declaration
    // snaps up to 2.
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

    // The counterfactual replaced the whole declaration — it is re-sent as-is.
    expect(quoteReservedEndpoint).toHaveBeenLastCalledWith(ORG.id, REFUSAL.alternatives[0].params)
    step.rerender(hook.result.current)
    expect(step.container.textContent ?? '').toContain('32 tok/s · 4096 ctx · 4×')
    step.unmount()
  })
})
