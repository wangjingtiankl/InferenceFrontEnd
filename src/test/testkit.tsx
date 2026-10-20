// Shared hook-render harness for page-hook specs — the repo has no
// @testing-library/react, so this is the minimal renderHook equivalent:
// React 19 `act` + `createRoot` into a jsdom div, exposing the hook's latest
// return value after every render.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactElement, ReactNode } from 'react'
import { useOrg } from '@/stores/org'
import type { Org } from '@/types/api'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

export const ORG: Org = { id: 'org-1', name: 'Org One', slug: 'org-one' } as Org

export function seedOrg(org: Org = ORG) {
  act(() => {
    useOrg.setState({ orgs: [org], activeOrgId: org.id, loading: false, error: null })
  })
  return org.id
}

export function resetOrg() {
  act(() => {
    useOrg.setState({ orgs: [], activeOrgId: null, loading: false, error: null })
  })
}

// Flush pending microtasks (query resolution, mutation callbacks) inside act so
// their state updates don't warn. Several rounds cover TanStack's chained
// fetch → resolve → effect updates.
export async function flush() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {})
  }
}

// Flush one MACROTASK tick inside act. TanStack's fetch → resolve → notify
// chain ends in a scheduled task, and React commits the resulting update on
// the next tick — so a query that starts AFTER the first render (a key that
// changes, a disabled query that becomes enabled) only reaches the component
// after a macrotask, not after the microtask rounds `flush()` does.
export async function flushTask() {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      const { promise, resolve } = Promise.withResolvers<void>()
      setTimeout(resolve, 0)
      await promise
    })
  }
}

export function makeQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

export function renderHook<T>(useHook: () => T, wrap?: (node: ReactElement) => ReactNode) {
  const result = { current: undefined as unknown as T }
  function Probe() {
    result.current = useHook()
    return null
  }
  const tree = wrap ? wrap(<Probe />) : <Probe />
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(tree)
  })
  return {
    result,
    rerender: () =>
      act(() => {
        root.render(tree)
      }),
    unmount: () =>
      act(() => {
        root.unmount()
      }),
  }
}

export function withQueryClient(qc: QueryClient) {
  return (node: ReactElement) => <QueryClientProvider client={qc}>{node}</QueryClientProvider>
}
