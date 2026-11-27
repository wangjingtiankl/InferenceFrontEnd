// gh #79 — the console could register a model but never take one away. `DELETE
// /api/models/{modelId}` was on the wire the whole time, so a wrong or stale
// registration stayed in every list and picker with no way out.
//
// What the page owes: the control exists, it is TIER 3 (a typed DELETE — the
// backend keeps the row but publishes no restore route, so an undo would be a
// lie), and the copy states what the write actually does: the row leaves the
// lists, live deployments are untouched.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { makeQueryClient, seedOrg, resetOrg, flush, ORG } from '@/test/testkit'
import type { Model, ModelVersion } from '@/types/api'
import { ModelDetail } from './ModelDetail'

const state = vi.hoisted(() => ({
  del: vi.fn(async (_orgId: string, _modelId: string) => undefined),
  model: {} as unknown as Model,
}))

vi.mock('react-i18next', async () => {
  // Keys are echoed with their interpolation options so an assertion names the
  // copy the console picked AND the name it put into it.
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o ? `«${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})»` : `«${k}»`,
    }),
  }
})

// The serverless estimate panel fetches on its own — out of scope here.
vi.mock('@/components/ServerlessEstimatePanel', () => ({ ServerlessEstimatePanel: () => null }))

const VERSIONS: ModelVersion[] = [
  {
    id: 'ver_base00000000000000', orgId: ORG.id, modelId: 'mdl_llamademo0000000000000', versionNumber: 1,
    tag: '8b-instruct', lifecycleState: 'available', visibility: 'private', manifestUri: 'm/1', lineageType: 'upload',
    detectionResult: { family: 'llama', parameterCount: 8, confidence: 'high' },
    createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
  } as unknown as ModelVersion,
]

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return {
    ...actual,
    fetchModel: vi.fn(async () => state.model),
    fetchModelVersions: vi.fn(async () => VERSIONS),
    fetchModelVersion: vi.fn(async () => VERSIONS[0]),
    deleteModel: state.del,
  }
})

function model(overrides: Partial<Model> = {}): Model {
  return {
    id: 'mdl_llamademo0000000000000', orgId: ORG.id, name: 'llama-demo', description: null,
    defaultVersionId: 'ver_base00000000000000', lifecycleState: 'active',
    createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
    ...overrides,
  } as unknown as Model
}

async function mountDetail(): Promise<{ container: HTMLElement }> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={makeQueryClient()}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/models/mdl_llamademo0000000000000']}>
          <Routes>
            <Route path="/models/:modelId" element={<ModelDetail />} />
            <Route path="/models" element={<div data-testid="models-list" />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
  await act(async () => {
    root.render(tree)
  })
  await flush()
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
  return { container }
}

function buttonByText(scope: ParentNode, text: string): HTMLButtonElement | undefined {
  return Array.from(scope.querySelectorAll('button')).find((b) => b.textContent === text)
}

function dialog(): HTMLElement {
  const el = document.querySelector('[role="dialog"]')
  expect(el).not.toBeNull()
  return el as HTMLElement
}

/** React tracks the input value itself — type through the native setter. */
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
  const del = buttonByText(container, '«modelDetail.delete»')
  expect(del).toBeDefined()
  await act(async () => {
    del?.click()
  })
  await flush()
  return dialog()
}

describe('ModelDetail — deleting a model (gh #79)', () => {
  beforeEach(() => {
    localStorage.clear()
    resetOrg()
    seedOrg()
    state.del.mockReset()
    state.del.mockImplementation(async () => undefined)
    state.model = model()
  })

  afterEach(() => {
    resetOrg()
    document.body.innerHTML = ''
  })

  it('asks for a typed DELETE before it removes anything', async () => {
    const { container } = await mountDetail()
    const box = await openDeleteDialog(container)

    const confirm = buttonByText(box, '«modelDetail.delete»')
    expect(confirm).toBeDefined()
    expect(confirm?.disabled).toBe(true)

    await act(async () => {
      confirm?.click()
    })
    expect(state.del).not.toHaveBeenCalled()

    await typePhrase('DELETE')
    await act(async () => {
      confirm?.click()
    })
    await flush()
    expect(state.del).toHaveBeenCalledTimes(1)
    expect(state.del).toHaveBeenCalledWith(ORG.id, 'mdl_llamademo0000000000000')
  })

  it('lands on the model list once the row is gone', async () => {
    const { container } = await mountDetail()
    const box = await openDeleteDialog(container)
    const confirm = buttonByText(box, '«modelDetail.delete»')

    await typePhrase('DELETE')
    await act(async () => {
      confirm?.click()
    })
    await flush()

    // A deleted model appears in no list and answers no picker — the detail
    // page it was on is not somewhere the operator goes next.
    expect(container.querySelector('[data-testid="models-list"]')).not.toBeNull()
  })

  it('says what the write does: out of the lists, no cascade to live deployments', async () => {
    const { container } = await mountDetail()
    const box = await openDeleteDialog(container)

    const desc = box.querySelector('#confirm-desc')?.textContent ?? ''
    expect(desc).toContain('«modelDetail.deleteDesc(name=llama-demo)»')
    // Tier 3 names its token, and the gate is the token itself.
    expect(box.textContent).toContain('DELETE')
  })

  it('offers no delete on a row that is already deleted', async () => {
    state.model = model({ lifecycleState: 'deleted' })
    const { container } = await mountDetail()

    expect(buttonByText(container, '«modelDetail.delete»')).toBeUndefined()
  })
})
