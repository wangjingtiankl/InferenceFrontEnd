import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ColdStartProgress } from './ColdStartProgress'
import { resolveColdStartProgress, type ResolvedColdStartProgress } from '@/lib/deploymentView'

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-i18next')>()
  return {
    ...actual,
    useTranslation: () => ({
      t: (k: string, o?: Record<string, unknown>) =>
        o && Object.keys(o).length > 0 ? `${k}(${Object.values(o).join('|')})` : k,
    }),
  }
})

const mounted: Array<() => void> = []

const FULL: ResolvedColdStartProgress = {
  phase: 'downloading_weights',
  bytesDone: 536_870_912,
  bytesTotal: 2_147_483_648,
  percent: 25,
  bytesPerSec: 12_582_912,
  sourceClass: 'network',
  updatedAt: '2026-11-01T00:00:30Z',
}

async function mount(progress: ResolvedColdStartProgress, variant?: 'block' | 'inline') {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => root.render(<ColdStartProgress progress={progress} variant={variant} />))
  mounted.push(() =>
    act(() => {
      root.unmount()
      container.remove()
    }),
  )
  return container
}

describe('ColdStartProgress', () => {
  afterEach(() => {
    for (const unmount of mounted.splice(0)) unmount()
  })

  it('renders phase, percent bar, bytes, rate and source when every field is present', async () => {
    const container = await mount(FULL)
    const text = container.textContent ?? ''
    expect(text).toContain('coldStartProgress.phases.downloading_weights')
    expect(text).toContain('coldStartProgress.percent(25)')
    expect(text).toContain('coldStartProgress.downloadedOf(512 MB|2.0 GB)')
    expect(text).toContain('coldStartProgress.rate(12 MB)')
    expect(text).toContain('coldStartProgress.sources.network')
    const bar = container.querySelector('[role="progressbar"]')
    expect(bar?.getAttribute('aria-valuenow')).toBe('25')
    expect(bar?.getAttribute('aria-valuetext')).toContain('25')
    expect(container.querySelector('[aria-live]')).toBeNull()
  })

  it('clamps overshoot display text to the total like the bar and percent', async () => {
    const resolved = resolveColdStartProgress({
      state: 'loading',
      coldStartProgress: {
        phase: 'downloading_weights',
        bytesDone: 3_000_000_000,
        bytesTotal: 2_147_483_648,
        bytesPerSec: 12_582_912,
        sourceClass: 'network',
        updatedAt: '2026-11-01T00:00:30Z',
      },
    })
    expect(resolved).not.toBeNull()
    const container = await mount(resolved!)
    expect(container.textContent ?? '').toContain('coldStartProgress.downloadedOf(2.0 GB|2.0 GB)')
    expect(container.textContent ?? '').toContain('coldStartProgress.percent(100)')
  })

  it('shows only the phase while provisioning before any byte is downloaded', async () => {
    const container = await mount({ ...FULL, phase: 'provisioning', bytesDone: 0, bytesTotal: null, percent: null, bytesPerSec: null, sourceClass: null })
    const text = container.textContent ?? ''
    expect(text).toContain('coldStartProgress.phases.provisioning')
    expect(text).not.toContain('coldStartProgress.downloaded')
    expect(text).not.toContain('coldStartProgress.rate')
  })

  it('renders no bar, no percent and no invented total when bytesTotal is null', async () => {
    const container = await mount({ ...FULL, bytesTotal: null, percent: null })
    const text = container.textContent ?? ''
    expect(text).toContain('coldStartProgress.downloaded(512 MB)')
    expect(text).not.toContain('coldStartProgress.percent')
    expect(text).not.toContain('downloadedOf')
    expect(container.querySelector('[role="progressbar"]')).toBeNull()
  })

  it('renders no rate when bytesPerSec is null', async () => {
    const container = await mount({ ...FULL, bytesPerSec: null })
    expect(container.textContent ?? '').not.toContain('coldStartProgress.rate')
  })

  it('renders no source label when sourceClass is null', async () => {
    const container = await mount({ ...FULL, sourceClass: null })
    expect(container.textContent ?? '').not.toContain('coldStartProgress.sources')
  })

  it.each(['provisioning', 'downloading', 'loading_engine'] as const)('renders the inline %s phase without a bar', async (phase) => {
    const container = await mount({ ...FULL, phase }, 'inline')
    const text = container.textContent ?? ''
    expect(text).toContain(`coldStartProgress.phases.${phase}`)
    expect(text).toContain('coldStartProgress.percent(25)')
    expect(container.querySelector('[role="progressbar"]')).toBeNull()
  })
})
