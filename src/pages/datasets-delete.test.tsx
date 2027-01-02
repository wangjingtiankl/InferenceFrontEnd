import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { makeQueryClient, seedOrg, resetOrg, flush, flushTask, ORG } from '@/test/testkit'
import type { Dataset } from '@/types/api'
import { Datasets } from './Datasets'
import { datasetsKeys } from '@/lib/resources/datasets'

const state = vi.hoisted(() => ({
  rows: [] as Dataset[],
  del: vi.fn(async (_orgId: string, _datasetId: string) => undefined),
  create: vi.fn(async (_orgId: string, _payload: unknown) => ({ id: 'ds_new', name: 'dup-ds' } as unknown as Dataset)),
}))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o ? `«${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})»` : `«${k}»`,
    }),
  }
})

vi.mock('@/lib/resources/datasets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/datasets')>()
  return {
    ...actual,
    fetchDatasets: vi.fn(async () => ({ datasets: state.rows, total: state.rows.length })),
    deleteDataset: state.del,
    createDataset: state.create,
  }
})

function dataset(): Dataset {
  return {
    id: 'ds_eval0000000000000000',
    orgId: ORG.id,
    name: 'eval-dataset',
    format: 'jsonl',
    schema: { fields: { input: 'text', output: 'text' } },
    rowCount: 3,
    manifestUri: 'blobs/abc',
    projectId: null,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  } as unknown as Dataset
}

async function mountPage(): Promise<{
  container: HTMLElement
  unmount: () => void
  queryClient: ReturnType<typeof makeQueryClient>
}> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const queryClient = makeQueryClient()
  const tree: ReactElement = (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <Datasets />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
  await act(async () => {
    root.render(tree)
  })
  await flush()
  await flushTask()
  return { container, unmount: () => act(() => root.unmount()), queryClient }
}

async function typeSearch(container: HTMLElement, value: string) {
  const input = container.querySelector<HTMLInputElement>('input[aria-label="«datasets.search.ariaLabel»"]')
  expect(input).not.toBeNull()
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input?.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await flush()
}

function buttonByText(scope: ParentNode, text: string): HTMLButtonElement | undefined {
  return Array.from(scope.querySelectorAll('button')).find((b) => b.textContent === text)
}

function dialog(): HTMLElement {
  const el = document.querySelector('[role="dialog"]')
  expect(el).not.toBeNull()
  return el as HTMLElement
}

async function typePhrase(value: string) {
  const input = dialog().querySelector<HTMLInputElement>('#confirm-phrase')
  expect(input).not.toBeNull()
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input?.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function openDeleteDialog(container: HTMLElement): Promise<HTMLElement> {
  const button = container.querySelector<HTMLButtonElement>('button[aria-label="«datasets.delete.button(name=eval-dataset)»"]')
  expect(button).not.toBeNull()
  await act(async () => button?.click())
  await flush()
  return dialog()
}

describe('Datasets — soft-deleting a dataset (gh #80)', () => {
  let unmount: (() => void) | undefined

  beforeEach(() => {
    localStorage.clear()
    resetOrg()
    seedOrg()
    state.rows = [dataset()]
    state.create.mockClear()
    state.del.mockReset()
    state.del.mockImplementation(async () => {
      state.rows = []
    })
  })

  afterEach(() => {
    unmount?.()
    unmount = undefined
    resetOrg()
    document.body.innerHTML = ''
  })

  it('requires the typed token for both click and Enter before deleting', async () => {
    const { container, unmount: unmountPage } = await mountPage()
    unmount = unmountPage
    const box = await openDeleteDialog(container)
    const confirm = buttonByText(box, '«datasets.delete.action»')
    expect(confirm).toBeDefined()
    expect(confirm?.disabled).toBe(true)

    await act(async () => {
      confirm?.click()
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(state.del).not.toHaveBeenCalled()

    await typePhrase('DEL')
    expect(buttonByText(box, '«datasets.delete.action»')?.disabled).toBe(true)
    await typePhrase('DELETE')
    const unlocked = buttonByText(box, '«datasets.delete.action»')
    expect(unlocked?.disabled).toBe(false)
    await act(async () => unlocked?.click())
    await flush()
    await flushTask()

    expect(state.del).toHaveBeenCalledTimes(1)
    expect(state.del).toHaveBeenCalledWith(ORG.id, 'ds_eval0000000000000000')
    expect(container.querySelector('a[href="/training?datasetId=ds_eval0000000000000000"]')).toBeNull()
    expect(document.body.textContent).toContain('«datasets.delete.success»')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('states that submitted jobs continue, bytes stay, and there is no restore path', async () => {
    const { container, unmount: unmountPage } = await mountPage()
    unmount = unmountPage
    const box = await openDeleteDialog(container)
    expect(box.querySelector('#confirm-desc')?.textContent).toContain('«datasets.delete.description(name=eval-dataset)»')
    expect(box.textContent).toContain('DELETE')
  })

  it('row delete trigger is a weak red outline, quieter than the solid confirm', async () => {
    const { container, unmount: unmountPage } = await mountPage()
    unmount = unmountPage

    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label="«datasets.delete.button(name=eval-dataset)»"]')
    expect(trigger).not.toBeNull()
    expect(trigger!.className).toContain('border-enterprise-danger')
    expect(trigger!.className).toContain('text-enterprise-danger')
    expect(trigger!.className).not.toContain('bg-enterprise-danger text-enterprise-on-accent')

    const box = await openDeleteDialog(container)
    const confirm = buttonByText(box, '«datasets.delete.action»')
    expect(confirm!.className).toContain('bg-enterprise-danger')
    expect(confirm!.className).toContain('text-enterprise-on-accent')
  })

  it('shows the filter toolbar when datasets exist', async () => {
    const { container, unmount: unmountPage } = await mountPage()
    unmount = unmountPage

    expect(container.querySelector('input[aria-label="«datasets.search.ariaLabel»"]')).not.toBeNull()
  })

  it('hides the filter toolbar when the list itself is empty and no filter is active', async () => {
    state.rows = []
    const { container, unmount: unmountPage } = await mountPage()
    unmount = unmountPage

    expect(container.querySelector('input[aria-label="«datasets.search.ariaLabel»"]')).toBeNull()
    expect(container.textContent).toContain('«datasets.empty.noDatasets»')
  })

  it('keeps the filter toolbar when the list empties but a search filter is still active', async () => {
    const { container, unmount: unmountPage, queryClient } = await mountPage()
    unmount = unmountPage

    await typeSearch(container, 'eval')
    expect(container.querySelector('input[aria-label="«datasets.search.ariaLabel»"]')).not.toBeNull()

    state.rows = []
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: datasetsKeys.all(ORG.id) })
    })
    await flush()
    await flushTask()

    expect(container.querySelector('input[aria-label="«datasets.search.ariaLabel»"]')).not.toBeNull()
    expect(container.textContent).toContain('«datasets.empty.noDatasets»')
  })

  it('carries the dataset own project into training and eval links, not the page filter', async () => {
    const row = dataset() as unknown as Record<string, unknown>
    row.projectId = 'proj-9'
    state.rows = [row as unknown as Dataset]
    const { container, unmount: unmountPage } = await mountPage()
    unmount = unmountPage

    expect(container.querySelector('a[href="/training?datasetId=ds_eval0000000000000000&projectId=proj-9"]')).not.toBeNull()
    expect(container.querySelector('a[href="/eval?new=1&datasetId=ds_eval0000000000000000&projectId=proj-9"]')).not.toBeNull()
  })

  it('warns before creating a same-name same-source duplicate and allows deliberate reuse', async () => {
    const row = dataset() as unknown as Record<string, unknown>
    row.name = 'dup-ds'
    row.manifestUri = 's3://manual/dup-ds/manifest.json'
    row.projectId = null
    state.rows = [row as unknown as Dataset]
    const { container, unmount: unmountPage } = await mountPage()
    unmount = unmountPage

    const openForm = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('«datasets.create.title»'))
    await act(async () => openForm?.click())
    await flush()

    const setValue = async (selector: string, value: string) => {
      const input = container.querySelector<HTMLInputElement>(selector)
      expect(input).not.toBeNull()
      await act(async () => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
        setter?.call(input, value)
        input?.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    await setValue('#ds-name', 'dup-ds')
    await setValue('#ds-source', 's3://manual/dup-ds/manifest.json')

    const form = container.querySelector<HTMLFormElement>('#ds-create-form')
    expect(form).not.toBeNull()
    await act(async () => {
      form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    await flush()
    await flushTask()
    expect(container.textContent).toContain('«datasets.form.dupTitle»')
    expect(state.create).not.toHaveBeenCalled()

    const confirm = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === '«datasets.form.dupConfirm»')
    await act(async () => confirm?.click())
    await flush()
    await flushTask()
    expect(state.create).toHaveBeenCalledTimes(1)
  })

  it('keeps the row and reports the API failure when deletion is refused', async () => {
    state.del.mockImplementation(async () => {
      throw new Error('delete refused')
    })
    const { container, unmount: unmountPage } = await mountPage()
    unmount = unmountPage
    const box = await openDeleteDialog(container)
    await typePhrase('DELETE')
    const confirm = buttonByText(box, '«datasets.delete.action»')
    await act(async () => confirm?.click())
    await flush()
    await flushTask()

    expect(state.del).toHaveBeenCalledTimes(1)
    expect(container.querySelector('a[href="/training?datasetId=ds_eval0000000000000000"]')).not.toBeNull()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.body.textContent).toContain('«datasets.delete.failed»')
  })
})
