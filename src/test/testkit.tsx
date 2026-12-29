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
  for (const k of Object.keys(sessionStorage)) {
    if (k.startsWith('togence:deploy-draft:')) sessionStorage.removeItem(k)
  }
}

export async function flush() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {})
  }
}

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
