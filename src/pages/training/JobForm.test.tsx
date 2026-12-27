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

function formWithEstimate(estimateQ: unknown, patch: Record<string, unknown> = {}): ReturnType<typeof useJobForm> {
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
    estimateQ,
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

function actions(): ReturnType<typeof useJobActions> {
  return {
    submit: { mutate: vi.fn(), isPending: false, isSuccess: false },
    submitErr: null,
    submitIsQuotaError: false,
    submitIsUpstreamUnreachable: false,
  } as unknown as ReturnType<typeof useJobActions>
}

async function renderForm(estimateQ: unknown, patch: Record<string, unknown> = {}): Promise<HTMLElement> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  const tree: ReactElement = (
    <MemoryRouter>
      <JobForm
        form={formWithEstimate(estimateQ, patch)}
        actions={actions()}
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
  it('shows the estimated price and its provenance copy', async () => {
    const container = await renderForm({
      data: { priceCents: 12345, confidence: 'heuristic', priceProvenance: 'heuristic' },
      isLoading: false,
      isError: false,
    })

    expect(container.textContent).toContain('«training.price.label»')
    expect(container.textContent).toContain('training.price.value:¥123.45')
    expect(container.textContent).toContain('«training.price.heuristic»')
  })

  it('shows a loading state instead of a stale price', async () => {
    const container = await renderForm({ data: undefined, isLoading: true, isError: false })

    expect(container.textContent).toContain('«training.price.loading»')
    expect(container.textContent).not.toContain('training.price.value')
  })
})

describe('JobForm — curated import hint', () => {
  const noEstimate = { data: undefined, isLoading: false, isError: false }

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
  const noEstimate = { data: undefined, isLoading: false, isError: false }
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
})
