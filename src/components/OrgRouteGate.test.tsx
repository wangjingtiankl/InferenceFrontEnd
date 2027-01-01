import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactElement, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { OrgRouteGate, useOrgRouteSync } from '@/components/OrgRouteGate'
import { useOrg } from '@/stores/org'
import { flush, renderHook } from '@/test/testkit'
import type { Org } from '@/types/api'

const ORG_A: Org = { id: 'org-aaaaaaaa', name: 'Org A', slug: 'org-a' }
const ORG_B: Org = { id: 'org-bbbbbbbb', name: 'Org B', slug: 'org-b' }

function seed(orgs: Org[], activeOrgId: string | null) {
  act(() => {
    useOrg.setState({ orgs, activeOrgId, loading: false, error: null })
  })
}

function useProbe() {
  const state = useOrgRouteSync()
  const search = useLocation().search
  return { state, search }
}

const withRouter =
  (entry: string) =>
  (node: ReactElement): ReactNode => (
    <MemoryRouter initialEntries={[entry]}>{node}</MemoryRouter>
  )

const mounted: Array<() => void> = []

function mountHook(entry: string) {
  const h = renderHook(useProbe, withRouter(entry))
  mounted.push(h.unmount)
  return h
}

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

beforeEach(() => {
  localStorage.clear()
  act(() => {
    useOrg.setState({ orgs: [], activeOrgId: null, loading: true, error: null })
  })
})

afterEach(() => {
  while (mounted.length) mounted.pop()!()
  localStorage.clear()
})

describe('useOrgRouteSync', () => {
  it('reports loading while the org list is unresolved', () => {
    const { result } = mountHook('/models?orgId=org-aaaaaaaa')
    expect(result.current.state).toBe('loading')
  })

  it('honors a member-org deep link by switching the active org', async () => {
    const { result } = mountHook('/models?orgId=org-bbbbbbbb')
    seed([ORG_A, ORG_B], ORG_A.id)
    await flush()
    expect(useOrg.getState().activeOrgId).toBe(ORG_B.id)
    expect(result.current.state).toBe('synced')
    expect(result.current.search).toBe('?orgId=org-bbbbbbbb')
  })

  it('converges a non-member org param to the active org', async () => {
    const { result } = mountHook('/models?orgId=org-evil')
    seed([ORG_A], ORG_A.id)
    await flush()
    expect(useOrg.getState().activeOrgId).toBe(ORG_A.id)
    expect(result.current.search).toBe('?orgId=org-aaaaaaaa')
    expect(result.current.state).toBe('synced')
  })

  it('adopts the active org into a param-less URL', async () => {
    const { result } = mountHook('/models')
    seed([ORG_A], ORG_A.id)
    await flush()
    expect(result.current.search).toBe('?orgId=org-aaaaaaaa')
    expect(result.current.state).toBe('synced')
  })

  it('drops the param when the user has no orgs', async () => {
    const { result } = mountHook('/models?orgId=org-evil')
    seed([], null)
    await flush()
    expect(result.current.search).toBe('')
    expect(result.current.state).toBe('synced')
  })

  it('leaves a matching param untouched', async () => {
    const { result } = mountHook('/models?orgId=org-aaaaaaaa')
    seed([ORG_A], ORG_A.id)
    await flush()
    expect(result.current.search).toBe('?orgId=org-aaaaaaaa')
    expect(useOrg.getState().activeOrgId).toBe(ORG_A.id)
  })

  it('clears deployment selections on an org switch while retaining unrelated filters', async () => {
    seed([ORG_A, ORG_B], ORG_A.id)
    const { result } = mountHook('/deployments?orgId=org-aaaaaaaa&modelId=m1&versionId=v1&projectId=p1&state=ready')
    act(() => useOrg.getState().switchOrg(ORG_B.id))
    await flush()
    expect(result.current.search).toBe('?orgId=org-bbbbbbbb&state=ready')
    expect(result.current.state).toBe('synced')
  })

  it.each(['/observability?deploymentId=d1&jobId=j1', '/audit?actorId=u1', '/eval?retry=r1&projectId=p1&candidateVersionId=v1&datasetId=d1'])(
    'discards organization-specific filters after switching from %s', async (route) => {
      seed([ORG_A, ORG_B], ORG_A.id)
      const { result } = mountHook(`${route}&orgId=org-aaaaaaaa&from=2026-12-01`)
      act(() => useOrg.getState().switchOrg(ORG_B.id))
      await flush()
      expect(result.current.search).toBe('?orgId=org-bbbbbbbb&from=2026-12-01')
    },
  )

  it('converges the URL after a store-driven switch instead of reverting it', async () => {
    const { result } = mountHook('/models?orgId=org-aaaaaaaa')
    seed([ORG_A, ORG_B], ORG_A.id)
    await flush()
    expect(result.current.search).toBe('?orgId=org-aaaaaaaa')
    act(() => {
      useOrg.getState().switchOrg(ORG_B.id)
    })
    await flush()
    expect(useOrg.getState().activeOrgId).toBe(ORG_B.id)
    expect(result.current.search).toBe('?orgId=org-bbbbbbbb')
  })
})

describe('OrgRouteGate', () => {
  it('blocks the Outlet until the org context is validated', async () => {
    const { container } = mountUi(
      '/models?orgId=org-bbbbbbbb',
      <OrgRouteGate>
        <p data-testid="page">page</p>
      </OrgRouteGate>,
    )
    expect(container.querySelector('[data-testid="page"]')).toBeNull()
    seed([ORG_A, ORG_B], ORG_A.id)
    await flush()
    expect(container.querySelector('[data-testid="page"]')).not.toBeNull()
    expect(useOrg.getState().activeOrgId).toBe(ORG_B.id)
  })
})
