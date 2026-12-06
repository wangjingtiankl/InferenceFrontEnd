import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InferenceLinesCard } from './InferenceLinesCard'
import type { InferenceBillingLine } from '@/types/api'

const state = vi.hoisted(() => ({ lines: [] as InferenceBillingLine[] }))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string) => (key === 'billing.lines.windowCoveredShort' ? 'included in package' : key),
    }),
  }
})

vi.mock('@/stores/locale', () => ({ useLocale: () => ({ locale: 'zh-CN' }) }))

vi.mock('./useInferenceLines', () => ({
  useInferenceLines: () => ({
    kindFilter: '',
    setKindFilter: vi.fn(),
    depInput: '',
    setDepInput: vi.fn(),
    setDepFilter: vi.fn(),
    first: { isLoading: false, isError: false, error: null, refetch: vi.fn() },
    lines: state.lines,
    nextCursor: null,
    linesAvailableFrom: null,
    moreLoading: false,
    moreErr: null,
    loadMore: vi.fn(),
    partialWindow: false,
  }),
}))

const mounted: Array<() => void> = []

function mount() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(<InferenceLinesCard rangeFrom="2026-12-01" rangeTo="2026-12-31" />))
  mounted.push(() => act(() => {
    root.unmount()
    container.remove()
  }))
  return container
}

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
})

describe('InferenceLinesCard package-covered costs', () => {
  it('renders zero plus an included label instead of a dash', () => {
    state.lines = [{
      id: 'line-1',
      kind: 'request',
      deploymentId: 'dep-1',
      requestId: 'req-1',
      cycleId: null,
      jobId: null,
      costCny: null,
      isColdStart: false,
      forwardPassSeconds: 0.4,
      coldStartSeconds: 0,
      activeSeconds: 0.4,
      idleSeconds: 0,
      grantSources: [],
      billedAt: '2026-12-06T00:00:00.000Z',
    }]
    const container = mount()
    const costCell = [...container.querySelectorAll('td')].find((cell) => cell.textContent?.includes('¥0.00'))

    expect(costCell).toBeDefined()
    expect(costCell!.textContent).toContain('included in package')
    expect(costCell!.textContent).not.toContain('—')
  })
})
