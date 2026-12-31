import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { RouteErrorBoundary } from '@/components/ErrorBoundary'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let shouldThrow = false

function Flaky() {
  if (shouldThrow) throw new Error('flaky boom')
  return <p data-testid="page">flaky page</p>
}

function RouteBomb() {
  const { pathname } = useLocation()
  if (pathname === '/bad') throw new Error('route boom')
  return <p data-testid="page">page:{pathname}</p>
}

let goto: (to: string) => void = () => {}
function NavProbe() {
  goto = useNavigate()
  return null
}

const mounted: Array<() => void> = []

function mountUi(entry: string, ui: ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<MemoryRouter initialEntries={[entry]}>{ui}</MemoryRouter>)
  })
  const unmount = () =>
    act(() => {
      root.unmount()
      container.remove()
    })
  mounted.push(unmount)
  return { container, unmount }
}

const shell = (page: ReactElement) => (
  <div data-testid="shell">
    <NavProbe />
    <Routes>
      <Route path="*" element={<RouteErrorBoundary>{page}</RouteErrorBoundary>} />
    </Routes>
  </div>
)

function findButton(container: HTMLElement, text: string) {
  return [...container.querySelectorAll('button')].find((b) => b.textContent === text)
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  shouldThrow = false
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  vi.restoreAllMocks()
})

describe('RouteErrorBoundary', () => {
  it('renders the fallback card on a render crash while shell chrome survives', () => {
    const { container } = mountUi('/bad', shell(<RouteBomb />))
    expect(container.textContent).toContain('common.errorTitle')
    expect(container.textContent).toContain('route boom')
    expect(container.querySelector('[data-testid="page"]')).toBeNull()
    expect(container.querySelector('[data-testid="shell"]')).not.toBeNull()
  })

  it('remounts the boundary on pathname change and renders the next route', () => {
    const { container } = mountUi('/bad', shell(<RouteBomb />))
    expect(container.textContent).toContain('common.errorTitle')
    act(() => {
      goto('/good')
    })
    expect(container.querySelector('[data-testid="page"]')?.textContent).toBe('page:/good')
    expect(container.textContent).not.toContain('common.errorTitle')
  })

  it('keeps form input across public language changes and clears it on a different page', () => {
    const { container } = mountUi('/calculator', shell(<input />))
    const input = () => container.querySelector('input')!
    input().value = '6789'
    act(() => { goto('/en/calculator') })
    expect(input().value).toBe('6789')
    act(() => { goto('/calculator') })
    expect(input().value).toBe('6789')
    act(() => { goto('/docs') })
    expect(input().value).toBe('')
  })
  it('resets the boundary in place when Retry is clicked', () => {
    shouldThrow = true
    const { container } = mountUi('/flaky', shell(<Flaky />))
    expect(container.textContent).toContain('common.errorTitle')
    shouldThrow = false
    const retry = findButton(container, 'common.retry')
    expect(retry).toBeTruthy()
    act(() => {
      retry!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(container.querySelector('[data-testid="page"]')?.textContent).toBe('flaky page')
    expect(container.textContent).not.toContain('common.errorTitle')
  })
})
