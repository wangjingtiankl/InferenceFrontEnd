import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { flush } from '@/test/testkit'
import type { TrainingJob } from '@/types/api'
import { NextStepStrip } from './NextStepStrip'

const displays = vi.hoisted(() => ({ map: new Map<string, string>() }))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return { ...actual, useTranslation: () => ({ t: (k: string) => `«${k}»` }) }
})

vi.mock('@/lib/modelDisplay', () => ({
  useVersionModelDisplay: () => displays.map,
}))

vi.mock('@/pages/landing/fx/HeroLightField', () => ({ HeroLightField: () => null }))

const mounted: Array<() => void> = []

function job(overrides: Record<string, unknown>): TrainingJob {
  return {
    id: 'job-1',
    orgId: 'org-1',
    baseModelId: 'model-1',
    baseVersionId: 'ver-base',
    datasetId: 'ds-1',
    method: 'lora',
    hyperparameters: {},
    state: 'completed',
    spec: null,
    outputVersionId: 'ver-out',
    resume: { count: 0, limit: 3 },
    error: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  } as unknown as TrainingJob
}

async function mount(tree: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<MemoryRouter>{tree}</MemoryRouter>)
  })
  await flush()
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

describe('NextStepStrip — compare hero naming', () => {
  afterEach(() => {
    while (mounted.length) mounted.pop()!()
    displays.map = new Map()
  })

  it('names both readable versions in the eyebrow and links the same pair', async () => {
    displays.map = new Map([
      ['ver-base', 'Demo Model · #1 · 8b-instruct'],
      ['ver-out', 'Demo Model · #2 · lora-ft'],
    ])
    const container = await mount(<NextStepStrip models={[]} jobs={[job({})]} runs={[]} deployments={[]} />)

    const eyebrow = container.querySelector('.desk-prompt p')?.textContent ?? ''
    expect(eyebrow).toContain('Demo Model · #1 · 8b-instruct')
    expect(eyebrow).toContain('Demo Model · #2 · lora-ft')
    const href = container.querySelector('.desk-prompt a')?.getAttribute('href') ?? ''
    expect(href).toContain('candidateVersionId=ver-out')
    expect(href).toContain('baseVersionId=ver-base')
  })

  it('falls back to explicit role labels when version ids are missing, without inventing names', async () => {
    const container = await mount(
      <NextStepStrip models={[]} jobs={[job({ baseVersionId: null, outputVersionId: 'ver-out' })]} runs={[]} deployments={[]} />,
    )

    const eyebrow = container.querySelector('.desk-prompt p')?.textContent ?? ''
    expect(eyebrow).toContain('«dashboard.nextStep.baseRole»')
  })

  it('does not present one version as both sides of the comparison', async () => {
    displays.map = new Map([['ver-base', 'Demo Model · #1 · 8b-instruct']])
    const container = await mount(
      <NextStepStrip models={[]} jobs={[job({ outputVersionId: 'ver-base' })]} runs={[]} deployments={[]} />,
    )

    const eyebrow = container.querySelector('.desk-prompt p')?.textContent ?? ''
    expect(eyebrow.split('Demo Model · #1 · 8b-instruct')).toHaveLength(2)
    expect(eyebrow).not.toContain('→')
  })
})
