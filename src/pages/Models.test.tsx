import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/toast'
import { useAuth } from '@/stores/auth'
import { flush, flushTask, makeQueryClient, resetOrg, seedOrg } from '@/test/testkit'
import { Models } from './Models'
import { fetchModels } from '@/lib/resources/models'
import { importFromHub } from '@/lib/resources/hubImport'
import { fetchDedicatedModels } from '@/lib/resources/dedicatedCatalog'
import type * as modelsModule from '@/lib/resources/models'
import type * as hubImportModule from '@/lib/resources/hubImport'
import type * as dedicatedCatalogModule from '@/lib/resources/dedicatedCatalog'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (key: string) => key }) }
})

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof modelsModule>()
  return { ...actual, fetchModels: vi.fn() }
})

vi.mock('@/lib/resources/hubImport', async (importOriginal) => {
  const actual = await importOriginal<typeof hubImportModule>()
  return { ...actual, importFromHub: vi.fn() }
})

vi.mock('@/lib/resources/dedicatedCatalog', async (importOriginal) => {
  const actual = await importOriginal<typeof dedicatedCatalogModule>()
  return { ...actual, fetchDedicatedModels: vi.fn() }
})

const USER_ID = '22222222-2222-4222-8222-222222222222'
const mounted: Array<() => void> = []

const choiceA = {
  id: 'variant-a',
  kind: 'safetensors',
  label: 'variant-a',
  fileCount: 3,
  includePaths: ['variant-a/config.json', 'variant-a/model.safetensors'],
}
const ambiguousError = { status: 422, details: { choices: [choiceA] } }

async function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/models?new=1']}>
          <Models />
        </MemoryRouter>
      </ToastProvider>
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

function setInputValue(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')!.set!
  act(() => {
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function submitHubForm(container: HTMLElement) {
  const form = container.querySelector('#hub-source')?.closest('form')
  act(() => {
    form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  resetOrg()
  seedOrg()
  useAuth.setState({ user: { id: USER_ID, email: 'owner@example.com', name: 'Owner' }, loading: false })
  vi.mocked(fetchModels).mockResolvedValue({ models: [], total: 0 } as never)
  vi.mocked(fetchDedicatedModels).mockResolvedValue([])
})

const CURATED_ENTRIES = [
  {
    modelKey: 'qwen/qwen2.5-7b-instruct',
    revision: 'r1',
    sources: ['dedicated'],
    requireShelf: true,
    onShelf: false,
    shelfDcCount: 0,
    engine: 'vllm',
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
  },
] as never[]

describe('platform curated section', () => {
  it('renders curated entries beside the self-import form', async () => {
    vi.mocked(fetchDedicatedModels).mockResolvedValue(CURATED_ENTRIES)
    const container = await mount()

    expect(container.textContent).toContain('models.curated.title')
    expect(container.textContent).toContain('qwen/qwen2.5-7b-instruct')
    expect(container.textContent).toContain('models.curated.sourceDedicated')
    expect(container.textContent).toContain('models.curated.sourceHotShelf')
    expect(container.textContent).toContain('models.curated.onShelf')
    expect(container.textContent).toContain('models.curated.onDemand')
    expect(container.textContent).toContain('models.curated.multiDc')
    expect(container.textContent).toContain('models.hubImport.selfHint')
    expect(container.querySelector('#hub-source')).not.toBeNull()
  })

  it('prefill writes the ModelScope URL into the import form without submitting', async () => {
    vi.mocked(fetchDedicatedModels).mockResolvedValue(CURATED_ENTRIES)
    const container = await mount()

    const keyEl = Array.from(container.querySelectorAll('*')).find((n) => n.textContent === 'qwen/qwen2.5-7b-instruct')
    const card = keyEl?.parentElement
    const btn = Array.from(card?.querySelectorAll('button') ?? []).find((b) =>
      (b.textContent ?? '').includes('models.curated.prefill'),
    )
    expect(btn).toBeTruthy()
    await act(async () => {
      btn?.click()
    })
    await flush()

    const source = container.querySelector<HTMLInputElement>('#hub-source')
    expect(source?.value).toBe('https://modelscope.cn/models/qwen/qwen2.5-7b-instruct')
    expect(vi.mocked(importFromHub)).not.toHaveBeenCalled()
  })

  it('hides the curated section on catalog error and keeps self-import usable', async () => {
    vi.mocked(fetchDedicatedModels).mockRejectedValue(new Error('404'))
    const container = await mount()
    await flush()
    await flushTask()

    expect(container.textContent).not.toContain('models.curated.title')
    expect(container.textContent).not.toContain('models.curated.prefill')
    expect(container.querySelector('#hub-source')).not.toBeNull()
    expect(container.textContent).toContain('models.noModels')
    expect(vi.mocked(importFromHub)).not.toHaveBeenCalled()
  })

  it('hides the curated section when the catalog is empty', async () => {
    vi.mocked(fetchDedicatedModels).mockResolvedValue([])
    const container = await mount()

    expect(container.textContent).not.toContain('models.curated.title')
    expect(container.querySelector('#hub-source')).not.toBeNull()
  })
})

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
})

describe('hub import — advanced includePaths stays collapsed by default', () => {
  it('hides the includePaths textarea behind the advanced toggle until expanded', async () => {
    const container = await mount()

    const wrap = container.querySelector('#hub-include-paths-wrap')
    expect(wrap?.hasAttribute('hidden')).toBe(true)
    expect(container.querySelector('#hub-include-paths')).not.toBeNull()

    const toggle = Array.from(container.querySelectorAll('button')).find((b) => (b.textContent ?? '').includes('models.hubImport.advancedOptions'))
    expect(toggle?.getAttribute('aria-expanded')).toBe('false')

    await act(async () => {
      toggle?.click()
    })
    await flush()

    expect(toggle?.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector('#hub-include-paths-wrap')?.hasAttribute('hidden')).toBe(false)
  })

  it('collapses the advanced section again when the import source changes', async () => {
    const container = await mount()
    const toggle = Array.from(container.querySelectorAll('button')).find((b) => (b.textContent ?? '').includes('models.hubImport.advancedOptions'))
    await act(async () => {
      toggle?.click()
    })
    await flush()
    expect(container.querySelector('#hub-include-paths-wrap')?.hasAttribute('hidden')).toBe(false)

    const source = container.querySelector<HTMLInputElement>('#hub-source')!
    setInputValue(source, 'OwnerA/RepoA')
    await flush()

    expect(container.querySelector('#hub-include-paths-wrap')?.hasAttribute('hidden')).toBe(true)
    const toggleAfter = Array.from(container.querySelectorAll('button')).find((b) => (b.textContent ?? '').includes('models.hubImport.advancedOptions'))
    expect(toggleAfter?.getAttribute('aria-expanded')).toBe('false')
  })
})

describe('hub import — source change invalidation', () => {
  it('clears variant choices and includePaths when the source changes', async () => {
    vi.mocked(importFromHub).mockRejectedValueOnce(ambiguousError)
    const container = await mount()
    const source = container.querySelector<HTMLInputElement>('#hub-source')!
    setInputValue(source, 'OwnerA/RepoA')
    submitHubForm(container)
    await flush()
    await flushTask()

    expect(container.textContent).toContain('variant-a')

    setInputValue(source, 'OwnerB/RepoB')
    await flush()

    expect(container.textContent).not.toContain('variant-a')
    expect(container.querySelector<HTMLTextAreaElement>('#hub-include-paths')?.value).toBe('')
  })

  it('keeps choices when the source has surrounding whitespace', async () => {
    vi.mocked(importFromHub).mockRejectedValueOnce(ambiguousError)
    const container = await mount()
    const source = container.querySelector<HTMLInputElement>('#hub-source')!
    setInputValue(source, '  OwnerA/RepoA  ')
    submitHubForm(container)
    await flush()
    await flushTask()

    expect(vi.mocked(importFromHub)).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ source: 'OwnerA/RepoA' }),
    )
    expect(container.textContent).toContain('variant-a')
  })

  it('ignores a choices response that resolves after the source changed', async () => {
    let rejectFlight!: (e: unknown) => void
    vi.mocked(importFromHub).mockImplementationOnce(
      () => new Promise((_resolve, reject) => { rejectFlight = reject }),
    )
    const container = await mount()
    const source = container.querySelector<HTMLInputElement>('#hub-source')!
    setInputValue(source, 'OwnerA/RepoA')
    submitHubForm(container)
    await flush()

    setInputValue(source, 'OwnerB/RepoB')
    act(() => { rejectFlight(ambiguousError) })
    await flush()
    await flushTask()

    expect(container.textContent).not.toContain('variant-a')
  })
})
