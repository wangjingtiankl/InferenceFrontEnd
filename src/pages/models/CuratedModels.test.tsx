import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CuratedModels } from './CuratedModels'
import type { DedicatedCatalogEntry } from '@/lib/resources/dedicatedCatalog'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, opts?: Record<string, unknown>) => (opts?.value ? `${key}:${String(opts.value)}` : key),
    }),
  }
})

const mounted: Array<() => void> = []

const ENTRIES: DedicatedCatalogEntry[] = [
  {
    modelKey: 'qwen/qwen2.5-7b-instruct',
    revision: 'r1',
    sources: ['dedicated'],
    requireShelf: true,
    onShelf: false,
    shelfDcCount: 0,
    engine: 'vllm',
    quantization: 'awq',
    maxModelLen: 131072,
    verifiedSingleStreamTps: 58.4,
    verifiedTtftMs: 320,
  },
  {
    modelKey: 'deepseek-ai/deepseek-r1-distill-qwen-7b',
    revision: null,
    sources: ['hot-shelf'],
    requireShelf: false,
    onShelf: true,
    shelfDcCount: 2,
  },
  {
    modelKey: 'qwen/qwen2.5-14b-instruct',
    revision: 'r2',
    sources: ['dedicated', 'hot-shelf'],
    requireShelf: true,
    onShelf: true,
    shelfDcCount: 1,
    engine: 'vllm',
  },
]

async function mount(onPrefill = vi.fn(), entries: DedicatedCatalogEntry[] = ENTRIES) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = <CuratedModels models={entries} onPrefill={onPrefill} />
  await act(async () => root.render(tree))
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return { container, onPrefill: onPrefill as ReturnType<typeof vi.fn> }
}

function cardFor(container: HTMLElement, modelKey: string): HTMLElement {
  const el = Array.from(container.querySelectorAll('*')).find((n) => n.textContent === modelKey)
  if (!el) throw new Error(`card not found for ${modelKey}`)
  return el.parentElement as HTMLElement
}

function filterButton(container: HTMLElement, labelKey: string): HTMLButtonElement {
  const btn = Array.from(container.querySelectorAll('button')).find((b) => (b.textContent ?? '').includes(labelKey))
  if (!btn) throw new Error(`filter button not found: ${labelKey}`)
  return btn as HTMLButtonElement
}

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
})

describe('CuratedModels — source/shelf badges and verified summary', () => {
  it('renders dedicated-only, hot-shelf-only, and union entries with source + shelf badges', async () => {
    const { container } = await mount()
    const text = container.textContent ?? ''

    expect(text).toContain('models.curated.title')

    const dedicatedOnly = cardFor(container, 'qwen/qwen2.5-7b-instruct')
    expect(dedicatedOnly.textContent).toContain('models.curated.sourceDedicated')
    expect(dedicatedOnly.textContent).not.toContain('models.curated.sourceHotShelf')
    expect(dedicatedOnly.textContent).toContain('models.curated.onDemand')
    expect(dedicatedOnly.textContent).not.toContain('models.curated.onShelf')
    expect(dedicatedOnly.textContent).not.toContain('models.curated.multiDc')
    expect(dedicatedOnly.textContent).toContain('vllm')
    expect(dedicatedOnly.textContent).toContain('awq')
    expect(dedicatedOnly.textContent).toContain('131,072')
    expect(dedicatedOnly.textContent).toContain('models.curated.verifiedTps:')
    expect(dedicatedOnly.textContent).toContain('models.curated.verifiedTtft:')

    const hotOnly = cardFor(container, 'deepseek-ai/deepseek-r1-distill-qwen-7b')
    expect(hotOnly.textContent).toContain('models.curated.sourceHotShelf')
    expect(hotOnly.textContent).not.toContain('models.curated.sourceDedicated')
    expect(hotOnly.textContent).toContain('models.curated.onShelf')
    expect(hotOnly.textContent).toContain('models.curated.multiDc')
    expect(hotOnly.textContent).not.toContain('models.curated.verifiedTps')

    const union = cardFor(container, 'qwen/qwen2.5-14b-instruct')
    expect(union.textContent).toContain('models.curated.sourceDedicated')
    expect(union.textContent).toContain('models.curated.sourceHotShelf')
    expect(union.textContent).toContain('models.curated.onShelf')
    expect(union.textContent).not.toContain('models.curated.multiDc')
    expect(union.textContent).not.toContain('models.curated.verifiedTps')
    expect(union.textContent).not.toContain('models.curated.verifiedTtft')
  })

  it('renders a verified zero metric instead of treating it as absent', async () => {
    const { container } = await mount(vi.fn(), [
      {
        modelKey: 'owner/zero-ttft-model',
        revision: null,
        sources: ['dedicated'],
        requireShelf: true,
        onShelf: false,
        shelfDcCount: 0,
        verifiedTtftMs: 0,
      },
    ])
    const card = cardFor(container, 'owner/zero-ttft-model')
    expect(card.textContent).toContain('models.curated.verifiedTtft:0')
  })

  it('never renders machine/shelf identities beyond the count badge', async () => {
    const { container } = await mount()
    const text = container.textContent ?? ''
    expect(text).not.toMatch(/sha256|providerId|gpuType/i)
  })

  it('calls onPrefill with the clicked entry and does not submit anything itself', async () => {
    const { container, onPrefill } = await mount()
    const card = cardFor(container, 'qwen/qwen2.5-7b-instruct')
    const btn = Array.from(card.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('models.curated.prefill'),
    )
    expect(btn).toBeTruthy()
    await act(async () => {
      btn?.click()
    })
    expect(onPrefill).toHaveBeenCalledTimes(1)
    expect(onPrefill.mock.calls[0]![0].modelKey).toBe('qwen/qwen2.5-7b-instruct')
  })
})

describe('CuratedModels — source filter', () => {
  it('filters to dedicated-only ∪ union, then to hot-shelf ∪ union', async () => {
    const { container } = await mount()

    await act(async () => {
      filterButton(container, 'models.curated.filterDedicated').click()
    })
    let text = container.textContent ?? ''
    expect(text).toContain('qwen/qwen2.5-7b-instruct')
    expect(text).toContain('qwen/qwen2.5-14b-instruct')
    expect(text).not.toContain('deepseek-ai/deepseek-r1-distill-qwen-7b')

    await act(async () => {
      filterButton(container, 'models.curated.filterHotShelf').click()
    })
    text = container.textContent ?? ''
    expect(text).toContain('deepseek-ai/deepseek-r1-distill-qwen-7b')
    expect(text).toContain('qwen/qwen2.5-14b-instruct')
    expect(text).not.toContain('qwen/qwen2.5-7b-instruct')

    await act(async () => {
      filterButton(container, 'models.curated.filterAll').click()
    })
    text = container.textContent ?? ''
    expect(text).toContain('qwen/qwen2.5-7b-instruct')
  })
})
