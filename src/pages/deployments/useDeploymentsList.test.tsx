// 部署列表的分态计数守卫 —— #34 的原 bug：状态图上的每个数字只数当前页（药丸只数
// 当前页），页外的部署一个都看不见。这个 suite 钉住三件事：
//   1. 分态计数取的是探针的 total（组织级真数），不是当前页的行数；
//   2. 探针未落地前退回页内行数（首帧不闪 0）；
//   3. 页头徽章的 count 是列表 wire 的 total（组织级），不是页内行数。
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

/** The org-wide count the wire `total` carries — bigger than the page. */
const ORG_TOTAL = 7

/** The org-wide per-state counts — what the probes read. Deliberately NOT the
 *  page's numbers: 'ready' is 3 org-wide but only 1 row on this page. */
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

/** The page the list serves: two rows — one ready, one idle. */
const PAGE_ROWS: Deployment[] = [
  deployment({ id: 'dep_a', state: 'ready' }),
  deployment({ id: 'dep_b', state: 'idle' }),
]

/** What the list read returns — a test may swap the page (an empty page is
 *  the sharpest form of the #34 bug: nothing on screen, plenty in the org). */
let listRows: Deployment[] = PAGE_ROWS

/** While set, every `?state=` probe read stays in flight — that is the window
 *  the "probe hasn't landed yet" fallback has to cover. */
let probeGate: Promise<void> | null = null

/**
 * The deployments read, stubbed on the WIRE (not on the resource module): the
 * list answers the page rows + the org total, a `?state=` probe answers only
 * that state's org total.
 */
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
  // Unmount FIRST: a still-mounted hook keeps its org-scoped queries alive.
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

    // The list landed: the header badge reads the wire total (7), not the 2 rows.
    expect(result.current.deployments).toHaveLength(2)
    expect(result.current.count).toBe(ORG_TOTAL)

    // The probes have NOT landed → the pills still read the page's visible rows.
    expect(result.current.stateCounts.ready).toBe(1)
    expect(result.current.stateCounts.failed).toBe(0)

    // Release the probes.
    await act(async () => {
      gate.resolve()
      await gate.promise
    })
    await settle()

    // The org-wide probe totals win: 'ready' is 3 org-wide (not the 1 row on
    // this page), and 'failed' is 1 org-wide even though no row of it is here.
    expect(result.current.stateCounts.ready).toBe(3)
    expect(result.current.stateCounts.idle).toBe(2)
    expect(result.current.stateCounts.failed).toBe(1)

    // The probe asked for the state and a single row — ?state=ready&limit=1.
    const probeUrl = f.mock.calls.map(([u]) => String(u)).find((u) => u.includes('state=ready'))
    expect(probeUrl).toBeDefined()
    expect(probeUrl).toContain('limit=1')
  })

  it('counts the org-wide states even when the page itself is empty', async () => {
    // The sharpest form of the #34 bug: nothing on screen, plenty in the org.
    listRows = []
    installFetch()
    const { result } = mount()
    await settle()

    expect(result.current.deployments).toHaveLength(0)
    // The page shows nothing — but the org has 3 ready deployments.
    expect(result.current.stateCounts.ready).toBe(3)
    expect(result.current.stateCounts.failed).toBe(1)
    // …and the header badge is the org total, not the (empty) page.
    expect(result.current.count).toBe(ORG_TOTAL)
  })

  it('keeps the probe key distinct from the list key — no same-key cache collision', () => {
    const listKey = deploymentsKeys.list(ORG_ID)
    const probeKey = deploymentsKeys.stateTotal('ready')(ORG_ID)
    expect(probeKey).not.toEqual(listKey)
    // …while staying UNDER the list prefix, so one invalidation refreshes both.
    expect(probeKey.slice(0, listKey.length)).toEqual(listKey)
  })
})
