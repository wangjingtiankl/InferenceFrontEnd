// ADR-0045 model surfaces — the Models page's only create path is the
// ModelScope import (no weight-upload affordance remains), and ModelDetail
// renders the upload-adapter panel seam plus the version lineage badge
// (adapter rows name their parent base version). Rendered through the console's
// own providers, resources stubbed at the network seam, i18n echoing keys.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@/components/ui/toast'
import { makeQueryClient, seedOrg, resetOrg, flush } from '@/test/testkit'
import { Models } from './Models'
import { ModelDetail } from './ModelDetail'
import { shortId } from '@/lib/unwrap'
import type { Model, ModelVersion } from '@/types/api'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o ? `${k}(${Object.entries(o).map(([n, v]) => `${n}=${String(v)}`).join(',')})` : k,
    }),
  }
})

// The serverless estimate panel fetches on its own — out of scope here.
vi.mock('@/components/ServerlessEstimatePanel', () => ({ ServerlessEstimatePanel: () => null }))

const MODEL: Model = {
  id: 'mdl_llamademo0000000000000', orgId: 'org-1', name: 'llama-demo', description: null,
  defaultVersionId: 'ver_base00000000000000', lifecycleState: 'active',
  createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
} as unknown as Model

const VERSIONS: ModelVersion[] = [
  {
    id: 'ver_base00000000000000', orgId: 'org-1', modelId: MODEL.id, versionNumber: 1, tag: '8b-instruct',
    lifecycleState: 'available', visibility: 'private', manifestUri: 'm/1', lineageType: 'upload',
    detectionResult: { family: 'llama', parameterCount: 8, confidence: 'high' },
    createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
  } as unknown as ModelVersion,
  {
    id: 'ver_adapter00000000000', orgId: 'org-1', modelId: MODEL.id, versionNumber: 2, tag: 'lora-r8',
    lifecycleState: 'available', visibility: 'private', manifestUri: 'm/2', lineageType: 'fine_tune',
    parentVersionId: 'ver_base00000000000000',
    detectionResult: { family: 'llama', parameterCount: 8, confidence: 'high' },
    createdAt: '2026-10-02T00:00:00Z', updatedAt: '2026-10-02T00:00:00Z',
  } as unknown as ModelVersion,
]

vi.mock('@/lib/resources/models', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/models')>()
  return {
    ...actual,
    fetchModels: vi.fn(async () => ({ models: [MODEL], total: 1 })),
    fetchModel: vi.fn(async () => MODEL),
    fetchModelVersions: vi.fn(async () => VERSIONS),
  }
})

const mounted: Array<() => void> = []

function mount(node: ReactElement, initialEntries: string[]) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(
      <QueryClientProvider client={makeQueryClient()}>
        <ToastProvider>
          <MemoryRouter initialEntries={initialEntries}>{node}</MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    )
  })
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  return { container, text: () => container.textContent ?? '' }
}

async function settle() {
  await flush()
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}

beforeEach(() => {
  localStorage.clear()
  resetOrg()
  seedOrg()
})

afterEach(() => {
  for (const u of mounted) u()
  mounted.length = 0
  vi.clearAllMocks()
})

describe('Models page (ADR-0045)', () => {
  it('offers the ModelScope import as the only create path — no weight-upload affordance', async () => {
    const { container } = mount(<Models />, ['/models'])
    await settle()

    // open the import panel (collapsed by default; auto-opens only on an empty list)
    const toggle = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('models.importModel'),
    )
    // the header toggle speaks import language, not create/upload language
    expect(toggle).toBeDefined()
    expect(container.textContent).not.toContain('models.createModel')
    act(() => {
      toggle!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    await settle()

    // the import input is present…
    expect(container.querySelector('#hub-source')).not.toBeNull()
    // …and no upload UI remains: no file input anywhere, no manifest field.
    expect(container.querySelector('input[type="file"]')).toBeNull()
    expect(container.querySelector('#manifest-uri')).toBeNull()
  })
})

describe('ModelDetail (ADR-0045)', () => {
  it('renders the adapter-upload panel (file + base picker + submit) instead of weight upload', async () => {
    const { container } = mount(
      <Routes>
        <Route path="/models/:modelId" element={<ModelDetail />} />
      </Routes>,
      ['/models/mdl_llamademo0000000000000'],
    )
    await settle()

    // open the adapter panel
    const toggle = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('modelDetail.adapter.expand'),
    )
    expect(toggle).toBeDefined()
    act(() => {
      toggle!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    await settle()

    expect(container.querySelector('#adapter-file')).not.toBeNull()
    expect(container.querySelector('#adapter-base')).not.toBeNull()
    // weight upload + manifest affordances are gone
    expect(container.querySelector('#manifest-uri')).toBeNull()
    expect(container.textContent).not.toContain('modelDetail.createVersion.')
    // base picker offers this model's available, detected versions (backend
    // T1.2 admission rule — adapter versions inherit detection, so they qualify
    // as parents exactly as the backend would admit them)
    const select = container.querySelector('#adapter-base') as HTMLSelectElement
    const options = Array.from(select.options).map((o) => o.value)
    expect(options).toContain('ver_base00000000000000')
    expect(options).toContain('ver_adapter00000000000')
  })

  it('badges version lineage: adapter rows name their parent, base rows stay base', async () => {
    const { container } = mount(
      <Routes>
        <Route path="/models/:modelId" element={<ModelDetail />} />
      </Routes>,
      ['/models/mdl_llamademo0000000000000'],
    )
    await settle()

    const adapterBadge = container.querySelector('[title*="lineageAdapterTip"]')
    expect(adapterBadge).not.toBeNull()
    expect(adapterBadge!.textContent).toContain('modelDetail.versions.lineageAdapter')
    expect(adapterBadge!.getAttribute('title')).toContain(shortId('ver_base00000000000000'))

    const baseBadges = Array.from(container.querySelectorAll('[title="modelDetail.versions.lineageBaseTip"]'))
    expect(baseBadges.length).toBe(1)
    expect(baseBadges[0]!.textContent).toContain('modelDetail.versions.lineageBase')
  })
})
