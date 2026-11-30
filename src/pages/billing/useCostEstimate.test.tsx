import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flush, renderHook, resetOrg, seedOrg } from '@/test/testkit'
import { ApiError } from '@/lib/api'
import { useCostEstimate } from './useCostEstimate'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o ? `${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})` : `«${k}»`,
    }),
  }
})

const mocks = vi.hoisted(() => ({ estimate: vi.fn() }))

vi.mock('@/lib/resources/billing', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/lib/resources/billing')
  return {
    ...actual,
    fetchTrainingEstimate: mocks.estimate,
  }
})

const SCOPE_REFUSAL = new ApiError({
  code: 'training-lifecycle.BASE_MODEL_OUT_OF_SCOPE',
  message:
    'declared base size 70B is out of the self-serve training scope: LoRA/QLoRA covers a base of at most 16B — pick a base at or below that bound',
  status: 400,
})

const ARG_REFUSAL = new ApiError({
  code: 'core.INVALID_ARGUMENT',
  message: 'Invalid request arguments',
  status: 400,
  details: [
    { code: 'too_small', type: 'number', minimum: 0, inclusive: false, path: ['datasetRows'], message: 'Number must be greater than 0' },
  ],
})

async function run(handle: () => Promise<unknown> | void) {
  await act(async () => {
    await handle()
  })
  await flush()
}

describe('useCostEstimate — the refusal a customer reads (gh #319)', () => {
  beforeEach(() => resetOrg())

  it('renders the mapped scope copy instead of the wire sentence', async () => {
    seedOrg()
    mocks.estimate.mockRejectedValue(SCOPE_REFUSAL)
    const hook = renderHook(() => useCostEstimate())

    await run(() => hook.result.current.handleEstimate())

    expect(hook.result.current.err).toBe('«training.errors.baseOutOfScope»')
    expect(hook.result.current.err).not.toMatch(/ADR-\d+/)
    hook.unmount()
  })
})

describe('useCostEstimate — a refused configuration carries no price (gh #102)', () => {
  beforeEach(() => resetOrg())

  it('a refusal clears the previous estimate instead of re-labelling it', async () => {
    seedOrg()
    mocks.estimate.mockResolvedValueOnce({ priceCents: 15019, confidence: 'heuristic', priceProvenance: 'heuristic' })
    const hook = renderHook(() => useCostEstimate())

    await run(() => hook.result.current.handleEstimate())
    expect(hook.result.current.result?.estimate.priceCents).toBe(15019)

    mocks.estimate.mockRejectedValueOnce(SCOPE_REFUSAL)
    await run(() => hook.result.current.handleEstimate())

    expect(hook.result.current.result).toBeNull()
    expect(hook.result.current.err).toBe('«training.errors.baseOutOfScope»')
    hook.unmount()
  })

  it('the rendered configuration is the one that was priced, not the live form', async () => {
    seedOrg()
    mocks.estimate.mockResolvedValueOnce({ priceCents: 15019, confidence: 'heuristic', priceProvenance: 'heuristic' })
    const hook = renderHook(() => useCostEstimate())

    await run(() => hook.result.current.setMethod('qlora'))
    await run(() => hook.result.current.handleEstimate())
    await run(() => hook.result.current.setModelSizeB(70))

    expect(hook.result.current.modelSizeB).toBe(70)
    expect(hook.result.current.result?.config).toEqual({ modelSizeB: 7, datasetRows: 10000, method: 'qlora', epochs: 3 })
    hook.unmount()
  })

  it('the invalid-argument banner names the field and its bound', async () => {
    seedOrg()
    mocks.estimate.mockRejectedValueOnce(ARG_REFUSAL)
    const hook = renderHook(() => useCostEstimate())

    await run(() => hook.result.current.handleEstimate())

    expect(hook.result.current.err).toContain('core.INVALID_ARGUMENT: Invalid request arguments')
    expect(hook.result.current.err).toContain('billing.estimate.datasetRowsLabel')
    expect(hook.result.current.err).toContain('common.validation.greaterThan')
    expect(hook.result.current.err).toContain('min=0')
    expect(hook.result.current.result).toBeNull()
    hook.unmount()
  })
})
