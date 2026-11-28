import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  flush,
  flushTask,
  makeQueryClient,
  renderHook,
  resetOrg,
  seedOrg,
  withQueryClient,
} from '@/test/testkit'
import { stubFetch, stubResponse } from '@/test/fetch-stub'
import { deploymentsKeys } from '@/lib/resources/deployments'
import { useDeploymentsList } from './useDeploymentsList'
import type { Deployment } from '@/types/api'

const ORG_ID = 'org-1'

const ORG_TOTAL = 7

const ORG_STATE_TOTALS: Record<string, number> = {
  ready: 3,
  idle: 2,
  failed: 1,
  scaled_to_zero: 1,
}

function deployment(overrides: Partial<Deployment> = {}): Deployment {
  return {
    id: 'dep_1',
    orgId: ORG_ID,
    modelId: 'mdl_1',
    versionId: 'ver_1',
    name: 'dep',
    state: 'ready',
    endpointUrl: null,
    billingMode: 'metered',
    keepWarm: false,
    reservedUntil: null,
    projectId: null,
    coldStartEstimate: null,
    startupClass: null,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    ...overrides,
  }
}

const PAGE_ROWS: Deployment[] = [
  deployment({ id: 'dep_a', state: 'ready' }),
  deployment({ id: 'dep_b', state: 'idle' }),
]

let listRows: Deployment[] = PAGE_ROWS

let probeGate: Promise<void> | null = null

function installFetch() {
  return stubFetch([
    [
      '/deployments',
      (_body, url) => {
        const params = new URL(url, 'http://localhost').searchParams
        const state = params.get('state')
        if (!state) {
          return stubResponse({ success: true, data: { deployments: listRows, total: ORG_TOTAL } })
        }
        const res = stubResponse({ success: true, data: { deployments: [], total: ORG_STATE_TOTALS[state] ?? 0 } })
        const gate = probeGate
        if (!gate) return res
        const json = res.json.bind(res)
        res.json = async () => {
          await gate
          return json()
        }
        return res
      },
    ],
  ])
}

const mounted: Array<() => void> = []
const origFetch = globalThis.fetch

function mount() {
  const qc = makeQueryClient()
  const { result, unmount } = renderHook(() => useDeploymentsList(), withQueryClient(qc))
  mounted.push(unmount)
  return { result, unmount }
}

async function settle() {
  await flush()
  await flushTask()
}

beforeEach(() => {
  listRows = PAGE_ROWS
  probeGate = null
  seedOrg()
})

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
  resetOrg()
  globalThis.fetch = origFetch
})

describe('the deployments list counts', () => {
  it('counts every state from the probe total — the org-wide number, not the page rows', async () => {
    const gate = Promise.withResolvers<void>()
    probeGate = gate.promise
    const f = installFetch()
    const { result } = mount()
    await settle()

    expect(result.current.deployments).toHaveLength(2)
    expect(result.current.count).toBe(ORG_TOTAL)

    expect(result.current.stateCounts.ready).toBe(1)
    expect(result.current.stateCounts.failed).toBe(0)

    await act(async () => {
      gate.resolve()
      await gate.promise
    })
    await settle()

    expect(result.current.stateCounts.ready).toBe(3)
    expect(result.current.stateCounts.idle).toBe(2)
    expect(result.current.stateCounts.failed).toBe(1)

    const probeUrl = f.mock.calls.map(([u]) => String(u)).find((u) => u.includes('state=ready'))
    expect(probeUrl).toBeDefined()
    expect(probeUrl).toContain('limit=1')
  })

  it('counts the org-wide states even when the page itself is empty', async () => {
    listRows = []
    installFetch()
    const { result } = mount()
    await settle()

    expect(result.current.deployments).toHaveLength(0)
    expect(result.current.stateCounts.ready).toBe(3)
    expect(result.current.stateCounts.failed).toBe(1)
    expect(result.current.count).toBe(ORG_TOTAL)
  })

  it('keeps the probe key distinct from the list key — no same-key cache collision', () => {
    const listKey = deploymentsKeys.list(ORG_ID)
    const probeKey = deploymentsKeys.stateTotal('ready')(ORG_ID)
    expect(probeKey).not.toEqual(listKey)
    expect(probeKey.slice(0, listKey.length)).toEqual(listKey)
  })
})
