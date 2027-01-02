import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { JobForm } from './JobForm'
import type { useJobForm } from './useJobForm'
import type { useJobActions } from './useJobActions'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, opts?: Record<string, unknown>) => (opts?.price ? `${key}:${String(opts.price)}` : `«${key}»`),
    }),
  }
})

vi.mock('@/components/ProjectSelect', () => ({ ProjectSelect: () => null }))
vi.mock('./JobFormAdvanced', () => ({ JobFormAdvanced: () => null }))
vi.mock('./JobErrorHint', () => ({ JobErrorHint: () => null }))

const roots: Array<{ unmount: () => void }> = []

const QUOTE = {
  priceCents: 12345,
  chargedOn: 'job_completion',
  paramRange: '7B',
  parameterCountB: 7,
  datasetTokens: 1843200,
  tokensMethod: 'heuristic',
  epochs: 3,
  expectedWallSeconds: 3600,
  priceProvenance: 'quote',
  expectedWallProvenance: 'heuristic',
}

function formWithEstimate(quoteQ: unknown, patch: Record<string, unknown> = {}): ReturnType<typeof useJobForm> {
  return {
    baseModelId: 'm1',
    setBaseModelId: vi.fn(),
    baseVersionId: 'v1',
    setBaseVersionId: vi.fn(),
    datasetId: 'd1',
    setDatasetId: vi.fn(),
    method: 'lora',
    setMethod: vi.fn(),
    datasetSearch: '',
    setDatasetSearch: vi.fn(),
    projectId: '',
    setProjectId: vi.fn(),
    datasets: { isLoading: false, isError: false, refetch: vi.fn() },
    modelsQ: { isLoading: false },
    versionsQ: { isLoading: false },
    estimateQ: { data: undefined, isLoading: false, isError: false },
    quoteQ: { refetch: vi.fn(), ...(quoteQ as Record<string, unknown>) },
    quoteInput: { baseModelId: 'm1', baseVersionId: 'v1', datasetId: 'd1', method: 'lora' },
    datasetOptions: [],
    modelOptions: [],
    versionOptions: [],
    availableVersionCount: 0,
    filteredDatasets: [],
    advancedOpen: false,
    setAdvancedOpen: vi.fn(),
    ...patch,
  } as unknown as ReturnType<typeof useJobForm>
}

function actions(mutate: () => void = vi.fn()): ReturnType<typeof useJobActions> {
  return {
    submit: { mutate, isPending: false, isSuccess: false },
    submitErr: null,
    submitIsQuotaError: false,
    submitIsUpstreamUnreachable: false,
  } as unknown as ReturnType<typeof useJobActions>
}

async function renderForm(quoteQ: unknown, patch: Record<string, unknown> = {}, mutate?: () => void): Promise<HTMLElement> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  const tree: ReactElement = (
    <MemoryRouter>
      <JobForm
        form={formWithEstimate(quoteQ, patch)}
        actions={actions(mutate)}
        stateCounts={{}}
        filterState=""
        setFilterState={vi.fn()}
      />
    </MemoryRouter>
  )
  await act(async () => root.render(tree))
  return container
}

afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  document.body.innerHTML = ''
})

describe('JobForm — submit price', () => {
  it('shows the preview price with its settlement terms', async () => {
    const container = await renderForm({
      data: QUOTE,
      isLoading: false,
      isError: false,
    })

    expect(container.textContent).toContain('«training.price.label»')
    expect(container.textContent).toContain('training.price.value:¥123.45')
    expect(container.textContent).toContain('«training.quote.chargedOnCompletion»')
    expect(container.textContent).toContain('«training.quote.onlyTraining»')
    expect(container.textContent).toContain('«training.quote.tagTrain»')
    expect(container.textContent).toContain('«training.quote.tagHoldout»')
  })

  it('shows zero payable for a prepaid window even with a nonzero face price', async () => {
    const container = await renderForm({ data: { ...QUOTE, chargedOn: 'reserved_window' }, isLoading: false, isError: false })
    expect(container.textContent).toContain('training.price.value:¥0.00')
    expect(container.textContent).toContain('«training.quote.chargedOnReserved»')
    expect(container.textContent).not.toContain('¥123.45')
  })

  it('shows a loading state instead of a stale price', async () => {
    const container = await renderForm({ data: undefined, isLoading: true, isError: false })

    expect(container.textContent).toContain('«training.price.loading»')
    expect(container.textContent).not.toContain('training.price.value')
  })

  it('does not present a cached price as usable after a failed refresh', async () => {
    const container = await renderForm({ data: QUOTE, isLoading: false, isError: true, error: new Error('Unavailable') })
    expect(container.textContent).not.toContain('training.price.value:¥123.45')
    const submit = Array.from(container.querySelectorAll('button')).find(b => b.textContent?.includes('training.submit.button'))
    expect(submit?.disabled).toBe(true)
  })

  it('falls back to a labelled estimate when the quote fails, and blocks submit', async () => {
    const container = await renderForm(
      { data: undefined, isLoading: false, isError: true, error: new Error('DATASET_INVALID') },
      { estimateQ: { data: { priceCents: 9999, confidence: 'heuristic', priceProvenance: 'heuristic' }, isLoading: false, isError: false } },
    )

    expect(container.textContent).toContain('«training.price.failed»')
    expect(container.textContent).toContain('«training.price.quoteFailedGeneric»')
    expect(container.textContent).not.toContain('DATASET_INVALID')
    expect(container.textContent).toContain('training.price.estimateFallback:¥99.99')
    expect(container.textContent).toContain('«training.price.heuristic»')
    const submitButton = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('training.submit.button'))
    expect(submitButton?.disabled).toBe(true)
  })
})

describe('JobForm — curated import hint', () => {
  const noEstimate = { data: QUOTE, isLoading: false, isError: false }

  it('links to /models from the base-model step when no base models exist', async () => {
    const container = await renderForm(noEstimate, {
      baseModelId: '',
      baseVersionId: '',
      modelOptions: [],
    })

    expect(container.textContent).toContain('«training.form.noBaseCuratedLink»')
    const link = container.querySelector('a[href="/models"]')
    expect(link).not.toBeNull()
    expect(link?.textContent).toContain('«training.form.noBaseCuratedLink»')
  })

  it('hides the hint once at least one base model is selectable', async () => {
    const container = await renderForm(noEstimate, {
      baseModelId: '',
      baseVersionId: '',
      modelOptions: [{ id: 'm1', name: 'Base One' }],
    })

    expect(container.textContent).not.toContain('«training.form.noBaseCuratedLink»')
    expect(container.querySelector('a[href="/models"]')).toBeNull()
  })
})

describe('JobForm — quantization guard', () => {
  const noEstimate = { data: QUOTE, isLoading: false, isError: false }
  const submitButton = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('training.submit.button'))

  it('blocks qlora on an fp8 base and shows the LoRA guidance', async () => {
    const container = await renderForm(noEstimate, { method: 'qlora', selectedVersion: { id: 'v1', quantization: 'fp8' } })

    expect(container.textContent).toContain('«training.form.fp8QLoRAHint»')
    expect(submitButton(container)?.disabled).toBe(true)
  })

  it('blocks training a prequantized base', async () => {
    const container = await renderForm(noEstimate, { method: 'lora', selectedVersion: { id: 'v1', quantization: 'gguf' } })

    expect(container.textContent).toContain('«training.form.prequantizedHint»')
    expect(submitButton(container)?.disabled).toBe(true)
  })

  it('shows the generic quantization hint without blocking when no quantization is known', async () => {
    const container = await renderForm(noEstimate, { method: 'qlora' })

    expect(container.textContent).toContain('«training.form.quantizationHint»')
    expect(submitButton(container)?.disabled).toBe(false)
  })

  it('restores submit when switching an fp8 base from qlora back to lora', async () => {
    const setMethod = vi.fn()
    const container = await renderForm(noEstimate, { method: 'qlora', setMethod, selectedVersion: { id: 'v1', quantization: 'fp8' } })

    expect(submitButton(container)?.disabled).toBe(true)
    const loraButton = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('«training.methods.lora»'))
    await act(async () => {
      loraButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(setMethod).toHaveBeenCalledWith('lora')

    const switched = await renderForm(noEstimate, { method: 'lora', selectedVersion: { id: 'v1', quantization: 'fp8' } })
    expect(switched.textContent).not.toContain('«training.form.fp8QLoRAHint»')
    expect(submitButton(switched)?.disabled).toBe(false)
  })

  it('blocks a GGUF-level quantization base and Ctrl/Cmd+Enter cannot submit', async () => {
    const mutate = vi.fn()
    const container = await renderForm(noEstimate, { method: 'lora', selectedVersion: { id: 'v1', quantization: 'Q4_K_M' } }, mutate)

    expect(container.textContent).toContain('«training.form.prequantizedHint»')
    expect(submitButton(container)?.disabled).toBe(true)
    const target = submitButton(container) ?? container
    await act(async () => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    })
    await act(async () => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, bubbles: true }))
    })
    expect(mutate).not.toHaveBeenCalled()
  })

  it('blocks a modelFormat gguf base and Ctrl+Enter cannot submit', async () => {
    const mutate = vi.fn()
    const container = await renderForm(noEstimate, { method: 'lora', selectedVersion: { id: 'v1', modelFormat: 'gguf' } }, mutate)

    expect(container.textContent).toContain('«training.form.prequantizedHint»')
    expect(submitButton(container)?.disabled).toBe(true)
    const target = submitButton(container) ?? container
    await act(async () => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    })
    expect(mutate).not.toHaveBeenCalled()
  })

  it('Ctrl+Enter opens quote confirmation and confirming submits once', async () => {
    const mutate = vi.fn()
    const container = await renderForm(noEstimate, { method: 'lora', selectedVersion: { id: 'v1', quantization: 'bf16' } }, mutate)

    const target = submitButton(container) ?? container
    await act(async () => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    })
    expect(mutate).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('«training.confirm.title»')

    const confirmButtons = Array.from(document.querySelectorAll('button')).filter((b) => b.textContent?.includes('training.submit.button'))
    const confirmButton = confirmButtons.at(-1)
    await act(async () => {
      confirmButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(mutate).toHaveBeenCalledTimes(1)
  })

  it('blocks a >16B bf16 base and Ctrl/Cmd+Enter cannot submit', async () => {
    const mutate = vi.fn()
    const container = await renderForm(
      noEstimate,
      { method: 'lora', selectedVersion: { id: 'v1', quantization: 'bf16', detectionResult: { parameterCount: 27 } } },
      mutate,
    )

    expect(container.textContent).toContain('«training.form.largeBase16BitHint»')
    expect(submitButton(container)?.disabled).toBe(true)
    const target = submitButton(container) ?? container
    await act(async () => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    })
    await act(async () => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, bubbles: true }))
    })
    expect(mutate).not.toHaveBeenCalled()
  })

  it('allows a >16B fp8 base with lora', async () => {
    const container = await renderForm(noEstimate, {
      method: 'lora',
      selectedVersion: { id: 'v1', quantization: 'fp8', detectionResult: { parameterCount: 32 } },
    })

    expect(container.textContent).not.toContain('«training.form.largeBase16BitHint»')
    expect(submitButton(container)?.disabled).toBe(false)
  })

  it('blocks qlora on a >16B base with null quantization and Ctrl+Enter cannot submit', async () => {
    const mutate = vi.fn()
    const container = await renderForm(
      noEstimate,
      { method: 'qlora', selectedVersion: { id: 'v1', quantization: null, detectionResult: { parameterCount: 27 } } },
      mutate,
    )

    expect(container.textContent).toContain('«training.form.largeBase16BitHint»')
    expect(submitButton(container)?.disabled).toBe(true)
    const target = submitButton(container) ?? container
    await act(async () => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    })
    expect(mutate).not.toHaveBeenCalled()
  })

  it('blocks lora on a >16B base with null quantization (real BF16 wire)', async () => {
    const container = await renderForm(noEstimate, {
      method: 'lora',
      selectedVersion: { id: 'v1', quantization: null, detectionResult: { parameterCount: 27 } },
    })

    expect(container.textContent).toContain('«training.form.largeBase16BitHint»')
    expect(submitButton(container)?.disabled).toBe(true)
  })

  it('blocks qlora on a >16B fp8 base with the LoRA guidance', async () => {
    const container = await renderForm(noEstimate, {
      method: 'qlora',
      selectedVersion: { id: 'v1', quantization: 'fp8', detectionResult: { parameterCount: 27 } },
    })

    expect(container.textContent).toContain('«training.form.fp8QLoRAHint»')
    expect(submitButton(container)?.disabled).toBe(true)
  })

  it('blocks fp8_gguf and xfp8x tokens on a >16B base', async () => {
    const gguf = await renderForm(noEstimate, {
      method: 'lora',
      selectedVersion: { id: 'v1', quantization: 'fp8_gguf', detectionResult: { parameterCount: 27 } },
    })
    expect(gguf.textContent).toContain('«training.form.prequantizedHint»')
    expect(submitButton(gguf)?.disabled).toBe(true)

    const mixed = await renderForm(noEstimate, {
      method: 'lora',
      selectedVersion: { id: 'v1', quantization: 'xfp8x', detectionResult: { parameterCount: 27 } },
    })
    expect(mixed.textContent).toContain('«training.form.largeBase16BitHint»')
    expect(submitButton(mixed)?.disabled).toBe(true)
  })

  it('keeps bf16+qlora and null+qlora unblocked on a <=16B base', async () => {
    const bf16 = await renderForm(noEstimate, {
      method: 'qlora',
      selectedVersion: { id: 'v1', quantization: 'bf16', detectionResult: { parameterCount: 16 } },
    })
    expect(bf16.textContent).not.toContain('«training.form.largeBase16BitHint»')
    expect(submitButton(bf16)?.disabled).toBe(false)

    const nul = await renderForm(noEstimate, {
      method: 'qlora',
      selectedVersion: { id: 'v1', quantization: null, detectionResult: { parameterCount: 14 } },
    })
    expect(nul.textContent).not.toContain('«training.form.largeBase16BitHint»')
    expect(submitButton(nul)?.disabled).toBe(false)
  })

  it('does not let a top-level unknown token mask a detection-side fp8 on a >16B base', async () => {
    const container = await renderForm(noEstimate, {
      method: 'lora',
      selectedVersion: { id: 'v1', quantization: 'unknown', detectionResult: { parameterCount: 27, quantization: 'fp8' } },
    })

    expect(container.textContent).not.toContain('«training.form.largeBase16BitHint»')
    expect(submitButton(container)?.disabled).toBe(false)
  })
})
