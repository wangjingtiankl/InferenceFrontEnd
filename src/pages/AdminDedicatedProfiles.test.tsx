import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ApiError } from '@/lib/api'
import { makeQueryClient, flush, flushTask } from '@/test/testkit'
import { AdminDedicatedProfiles } from './AdminDedicatedProfiles'
import {
  createDedicatedProfile,
  deleteDedicatedProfile,
  fetchDedicatedProfiles,
  patchDedicatedProfile,
  replaceDedicatedProfile,
} from '@/lib/resources/dedicatedProfiles'
import type * as dedicatedModule from '@/lib/resources/dedicatedProfiles'
import type * as reactI18next from 'react-i18next'

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof reactI18next>()
  return { ...actual, useTranslation: () => ({ t: (k: string) => `«${k}»` }) }
})

const mocks = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: mocks.toast }) }))

vi.mock('@/lib/resources/dedicatedProfiles', async (importOriginal) => {
  const actual = await importOriginal<typeof dedicatedModule>()
  return {
    ...actual,
    fetchDedicatedProfiles: vi.fn(),
    createDedicatedProfile: vi.fn(),
    patchDedicatedProfile: vi.fn(),
    replaceDedicatedProfile: vi.fn(),
    deleteDedicatedProfile: vi.fn(),
  }
})

const PROFILE = {
  id: 'dp_1',
  modelKey: 'qwen/qwen3.8-0.6b-instruct',
  revision: null,
  gpuType: 'H20-96G',
  engine: 'vllm' as const,
  extra: {},
  requireShelf: true,
  dedicatedTier: 'dedicated-pro',
  verifiedSingleStreamTps: 128,
}

const PROFILE_LLM = {
  ...PROFILE,
  quantization: 'fp8',
  kvDtype: 'fp8' as const,
  maxModelLen: 32768,
  maxNumSeqs: 32,
  maxNumBatchedTokens: 8192,
  cpuOffloadGb: 16,
  cpuOffloadParams: ['experts'],
  compileCacheDir: '/opt/cache/vllm',
}

const DIFFUSERS_PROFILE = {
  id: 'dp_diffusers',
  modelKey: 'stabilityai/stable-diffusion-3.5-large',
  revision: null,
  gpuType: null,
  engine: 'diffusers' as const,
  extra: {},
  requireShelf: true,
  dedicatedTier: 'dedicated-pro',
  verifiedTtftMs: 400,
}

const SPEECH_PROFILE = {
  id: 'dp_speech',
  modelKey: 'funasr/paraformer-zh',
  revision: null,
  gpuType: null,
  engine: 'speech' as const,
  extra: {},
  requireShelf: false,
}

const mounted: Array<() => void> = []

async function mountPage() {
  const qc = makeQueryClient()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const tree: ReactElement = (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/admin/dedicated-profiles']}>
        <AdminDedicatedProfiles />
      </MemoryRouter>
    </QueryClientProvider>
  )
  await act(async () => root.render(tree))
  await flush()
  await flushTask()
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

function setSelect(el: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
  setter?.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

function engineSelect(container: HTMLElement): HTMLSelectElement {
  const select = Array.from(container.querySelectorAll('select')).find((s) => s.querySelector('option[value="diffusers"]'))
  if (!select) throw new Error('engine select not found')
  return select as HTMLSelectElement
}

function setInput(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  setter?.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('AdminDedicatedProfiles', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(fetchDedicatedProfiles).mockResolvedValue([PROFILE])
  })

  afterEach(() => {
    for (const unmount of mounted.splice(0)) unmount()
  })

  it('lists dedicated profiles with Shelf badge and verified metrics', async () => {
    const container = await mountPage()
    const text = container.textContent ?? ''
    expect(text).toContain('qwen/qwen3.8-0.6b-instruct')
    expect(text).toContain('adminDedicatedProfiles.badges.shelfRequired')
    expect(text).toContain('128 tok/s')
  })

  it('renders 403 operator error cleanly without retry', async () => {
    vi.mocked(fetchDedicatedProfiles).mockRejectedValue(
      new ApiError({ code: 'admin-guard.NOT_OPERATOR', message: 'Not operator', status: 403 }),
    )
    const container = await mountPage()
    expect(container.textContent).toContain('adminDedicatedProfiles.errors.notOperator')
  })

  it('validates inline and surfaces 409 conflict on create', async () => {
    vi.mocked(fetchDedicatedProfiles).mockResolvedValue([])
    vi.mocked(createDedicatedProfile).mockRejectedValue(
      new ApiError({ code: 'gpu-sizing.DEDICATED_PROFILE_CONFLICT', message: 'Duplicate', status: 409 }),
    )
    const container = await mountPage()
    const submitBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminDedicatedProfiles.actions.create'),
    )
    await act(async () => submitBtn?.click())
    expect(container.textContent).toContain('adminDedicatedProfiles.validation.modelKeyRequired')
    expect(createDedicatedProfile).not.toHaveBeenCalled()

    const modelInput = container.querySelector('input[placeholder="qwen/qwen3.8-0.6b-instruct"]') as HTMLInputElement
    await act(async () => setInput(modelInput, 'qwen/qwen3.8-0.6b-instruct'))
    await act(async () => submitBtn?.click())
    await flush()
    await flushTask()

    expect(createDedicatedProfile).toHaveBeenCalled()
    expect(container.textContent).toContain('adminDedicatedProfiles.errors.conflict')
  })

  it('patches and deletes an existing profile', async () => {
    vi.mocked(patchDedicatedProfile).mockResolvedValue({ ...PROFILE, requireShelf: false })
    vi.mocked(deleteDedicatedProfile).mockResolvedValue(undefined)
    const container = await mountPage()

    const editBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminDedicatedProfiles.actions.edit'),
    )
    await act(async () => editBtn?.click())
    const saveBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminDedicatedProfiles.actions.save'),
    )
    await act(async () => saveBtn?.click())
    await flush()
    expect(patchDedicatedProfile).toHaveBeenCalledWith('dp_1', expect.objectContaining({ modelKey: PROFILE.modelKey }))

    const delBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminDedicatedProfiles.actions.delete'),
    )
    await act(async () => delBtn?.click())
    const confirmBtn = Array.from(document.body.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('adminDedicatedProfiles.actions.delete'),
    ).at(-1)
    await act(async () => confirmBtn?.click())
    await flush()
    expect(deleteDedicatedProfile).toHaveBeenCalledWith('dp_1')
  })

  it('lists diffusers and speech profiles cleanly without LLM metrics', async () => {
    vi.mocked(fetchDedicatedProfiles).mockResolvedValue([DIFFUSERS_PROFILE, SPEECH_PROFILE])
    const container = await mountPage()
    const text = container.textContent ?? ''
    expect(text).toContain('stabilityai/stable-diffusion-3.5-large')
    expect(text).toContain('diffusers')
    expect(text).toContain('funasr/paraformer-zh')
    expect(text).toContain('speech')
    expect(text).not.toContain('tok/s')
    expect(text).not.toContain('undefined')
    expect(text).not.toContain('maxLen:')
    expect(text).not.toContain('kv:')
  })

  it('replaces (PUT) instead of patching when switching a vllm profile to diffusers, stripping LLM fields', async () => {
    vi.mocked(fetchDedicatedProfiles).mockResolvedValue([PROFILE_LLM])
    vi.mocked(replaceDedicatedProfile).mockResolvedValue(PROFILE_LLM)
    const container = await mountPage()

    const editBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminDedicatedProfiles.actions.edit'),
    )
    await act(async () => editBtn?.click())
    await act(async () => setSelect(engineSelect(container), 'diffusers'))
    const saveBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminDedicatedProfiles.actions.save'),
    )
    await act(async () => saveBtn?.click())
    await flush()
    await flushTask()

    expect(patchDedicatedProfile).not.toHaveBeenCalled()
    expect(replaceDedicatedProfile).toHaveBeenCalledTimes(1)
    const [id, input] = vi.mocked(replaceDedicatedProfile).mock.calls[0]!
    expect(id).toBe('dp_1')
    expect(input.engine).toBe('diffusers')
    for (const key of ['quantization', 'kvDtype', 'maxModelLen', 'maxNumSeqs', 'maxNumBatchedTokens', 'cpuOffloadGb', 'cpuOffloadParams', 'compileCacheDir'] as const) {
      expect(input).not.toHaveProperty(key)
    }
  })

  it('replaces (PUT) instead of patching when switching a vllm profile with cpuOffload to llama_cpp, clearing cpuOffload fields', async () => {
    vi.mocked(fetchDedicatedProfiles).mockResolvedValue([PROFILE_LLM])
    vi.mocked(replaceDedicatedProfile).mockResolvedValue(PROFILE_LLM)
    const container = await mountPage()
    expect(container.textContent).toContain('cpuOffload:16 GiB')

    const editBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminDedicatedProfiles.actions.edit'),
    )
    await act(async () => editBtn?.click())
    await act(async () => setSelect(engineSelect(container), 'llama_cpp'))
    const saveBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('adminDedicatedProfiles.actions.save'),
    )
    await act(async () => saveBtn?.click())
    await flush()
    await flushTask()

    expect(patchDedicatedProfile).not.toHaveBeenCalled()
    expect(replaceDedicatedProfile).toHaveBeenCalledTimes(1)
    const [, input] = vi.mocked(replaceDedicatedProfile).mock.calls[0]!
    expect(input.engine).toBe('llama_cpp')
    expect(input).not.toHaveProperty('cpuOffloadGb')
    expect(input).not.toHaveProperty('cpuOffloadParams')
    expect(input.quantization).toBe('fp8')
  })

  it('shows the create form without a duplicate empty state when the list is empty', async () => {
    vi.mocked(fetchDedicatedProfiles).mockResolvedValue([])
    const container = await mountPage()
    expect(container.querySelector('input[placeholder="qwen/qwen3.8-0.6b-instruct"]')).not.toBeNull()
    expect(container.textContent).not.toContain('adminDedicatedProfiles.empty')
  })
})
