import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { EMPTY_PROFILE_FORM, ProfileForm, validateProfileForm } from './ProfileForm'
import type { ProfileFormState } from './ProfileForm'
import type { DedicatedProfileInput } from '@/types/api'
import type * as reactI18next from 'react-i18next'

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof reactI18next>()
  return { ...actual, useTranslation: () => ({ t: (k: string) => `«${k}»` }) }
})

const LLM_ONLY_KEYS = ['quantization', 'kvDtype', 'maxModelLen', 'maxNumSeqs', 'maxNumBatchedTokens', 'cpuOffloadGb', 'cpuOffloadParams', 'compileCacheDir'] as const

const VLLM_STATE: ProfileFormState = {
  ...EMPTY_PROFILE_FORM,
  modelKey: 'qwen/qwen3.8-0.6b-instruct',
  engine: 'vllm',
  quantization: 'fp8',
  kvDtype: 'fp8',
  maxModelLen: '32768',
  maxNumSeqs: '32',
  maxNumBatchedTokens: '8192',
  cpuOffloadGb: '16',
  cpuOffloadParams: 'experts, layers.0.mlp',
  compileCacheDir: '/opt/cache/vllm',
  verifiedTtftMs: '185',
  dedicatedTier: 'dedicated-pro',
}

const t = (k: string) => k

describe('validateProfileForm LLM tuning fields', () => {
  it('keeps LLM tuning fields for vllm', () => {
    const result = validateProfileForm(VLLM_STATE, t)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.input).toMatchObject({
      engine: 'vllm',
      quantization: 'fp8',
      kvDtype: 'fp8',
      maxModelLen: 32768,
      maxNumSeqs: 32,
      maxNumBatchedTokens: 8192,
      cpuOffloadGb: 16,
      cpuOffloadParams: ['experts', 'layers.0.mlp'],
      compileCacheDir: '/opt/cache/vllm',
    })
  })

  it('rejects cpuOffloadParams without cpuOffloadGb, non-positive Gb, and invalid segments on vllm', () => {
    expect(validateProfileForm({ ...VLLM_STATE, cpuOffloadGb: '' }, t)).toEqual({
      ok: false,
      error: 'adminDedicatedProfiles.validation.cpuOffloadParamsRequiresGb',
    })
    expect(validateProfileForm({ ...VLLM_STATE, cpuOffloadGb: '0' }, t)).toEqual({
      ok: false,
      error: 'adminDedicatedProfiles.validation.cpuOffloadGb',
    })
    expect(validateProfileForm({ ...VLLM_STATE, cpuOffloadParams: 'bad-param!' }, t)).toEqual({
      ok: false,
      error: 'adminDedicatedProfiles.validation.cpuOffloadParams',
    })
  })

  it('strips vllm-only cpuOffload fields for llama_cpp while keeping other LLM tuning', () => {
    const result = validateProfileForm({ ...VLLM_STATE, engine: 'llama_cpp' }, t)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.input).toMatchObject({ engine: 'llama_cpp', quantization: 'fp8', maxModelLen: 32768 })
    expect(result.input).not.toHaveProperty('cpuOffloadGb')
    expect(result.input).not.toHaveProperty('cpuOffloadParams')
  })

  it.each(['diffusers', 'speech'] as const)('strips LLM tuning fields for %s even with leftover vllm values', (engine) => {
    const result = validateProfileForm({ ...VLLM_STATE, engine }, t)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.input.engine).toBe(engine)
    expect(result.input).toMatchObject({ modelKey: VLLM_STATE.modelKey, verifiedTtftMs: 185, dedicatedTier: 'dedicated-pro' })
    for (const key of LLM_ONLY_KEYS) expect(result.input).not.toHaveProperty(key)
  })

  it('does not reject invalid leftover LLM values on non-LLM engines', () => {
    const result = validateProfileForm({ ...VLLM_STATE, engine: 'diffusers', maxModelLen: 'not-a-number', maxNumSeqs: '' }, t)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    for (const key of LLM_ONLY_KEYS) expect(result.input).not.toHaveProperty(key)
  })
})

const mounted: Array<() => void> = []

async function mountForm(initial: ProfileFormState, onSubmit: (input: DedicatedProfileInput) => void) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () =>
    root.render(<ProfileForm initial={initial} submitLabel="Save profile" submitting={false} error={null} onSubmit={onSubmit} />),
  )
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

async function clickSubmit(container: HTMLElement) {
  const btn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Save profile'))
  await act(async () => btn?.click())
}

describe('ProfileForm engine selector', () => {
  afterEach(() => {
    for (const unmount of mounted.splice(0)) unmount()
  })

  it('hides LLM fields and strips them from the payload after switching vllm -> diffusers', async () => {
    const onSubmit = vi.fn()
    const container = await mountForm(VLLM_STATE, onSubmit)
    expect(container.querySelector('input[placeholder="bf16 / fp8 / awq"]')).not.toBeNull()

    expect(container.querySelector('input[placeholder="experts"]')).not.toBeNull()

    await act(async () => setSelect(engineSelect(container), 'diffusers'))
    expect(container.querySelector('input[placeholder="experts"]')).toBeNull()
    expect(container.querySelector('input[placeholder="bf16 / fp8 / awq"]')).toBeNull()
    expect(container.querySelector('input[placeholder="/opt/cache/vllm"]')).toBeNull()
    expect(container.textContent).not.toContain('adminDedicatedProfiles.form.quantization')
    expect(container.textContent).not.toContain('adminDedicatedProfiles.form.maxModelLen')

    await clickSubmit(container)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    const input = onSubmit.mock.calls[0]![0] as Record<string, unknown>
    expect(input.engine).toBe('diffusers')
    expect(input.verifiedTtftMs).toBe(185)
    for (const key of LLM_ONLY_KEYS) expect(input).not.toHaveProperty(key)
  })

  it('hides LLM fields for speech and strips them from the payload', async () => {
    const onSubmit = vi.fn()
    const container = await mountForm({ ...VLLM_STATE, engine: 'speech' }, onSubmit)
    expect(container.querySelector('input[placeholder="bf16 / fp8 / awq"]')).toBeNull()
    expect(container.querySelector('input[placeholder="/opt/cache/vllm"]')).toBeNull()

    await clickSubmit(container)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    const input = onSubmit.mock.calls[0]![0] as Record<string, unknown>
    expect(input.engine).toBe('speech')
    for (const key of LLM_ONLY_KEYS) expect(input).not.toHaveProperty(key)
  })

  it('hides vllm-only cpuOffload fields for llama_cpp and strips them from the payload', async () => {
    const onSubmit = vi.fn()
    const container = await mountForm(VLLM_STATE, onSubmit)
    await act(async () => setSelect(engineSelect(container), 'llama_cpp'))
    expect(container.querySelector('input[placeholder="experts"]')).toBeNull()
    await clickSubmit(container)
    const input = onSubmit.mock.calls[0]![0] as Record<string, unknown>
    expect(input.engine).toBe('llama_cpp')
    expect(input).not.toHaveProperty('cpuOffloadGb')
    expect(input).not.toHaveProperty('cpuOffloadParams')
    expect(input.quantization).toBe('fp8')
  })

  it('keeps LLM fields for llama_cpp', async () => {
    const onSubmit = vi.fn()
    const container = await mountForm({ ...VLLM_STATE, engine: 'llama_cpp' }, onSubmit)
    expect(container.querySelector('input[placeholder="bf16 / fp8 / awq"]')).not.toBeNull()
    await clickSubmit(container)
    const input = onSubmit.mock.calls[0]![0] as Record<string, unknown>
    expect(input).toMatchObject({ engine: 'llama_cpp', quantization: 'fp8', kvDtype: 'fp8', maxModelLen: 32768 })
  })
})
