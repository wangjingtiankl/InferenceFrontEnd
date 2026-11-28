import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  flush,
  flushTask,
  makeQueryClient,
  renderHook,
  resetOrg,
  seedOrg,
  withQueryClient,
} from '@/test/testkit'
import { useInferenceLines } from './useInferenceLines'
import type { InferenceBillingLine } from '@/types/api'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({ t: (k: string) => k }),
  }
})

const state = vi.hoisted(() => ({
  lines: [] as unknown[],
  pageSize: 2,
  calls: [] as Array<{ cursor?: string; kind?: string; snapshotTime?: string }>,
  gate: null as null | Promise<void>,
}))

vi.mock('@/lib/resources/billing', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/billing')>()
  return {
    ...actual,
    fetchInferenceLines: vi.fn(
      async (
        _orgId: string,
        params?: { kind?: string; cursor?: string; snapshotTime?: string },
      ) => {
        const all = state.lines as InferenceBillingLine[]
        const filtered = params?.kind ? all.filter((l) => l.kind === params.kind) : all
        const start = params?.cursor ? filtered.findIndex((l) => l.id === params.cursor) + 1 : 0
        const page = filtered.slice(start, start + state.pageSize)
        const nextCursor =
          start + state.pageSize < filtered.length ? (page[page.length - 1]?.id ?? null) : null
        state.calls.push({ cursor: params?.cursor, kind: params?.kind, snapshotTime: params?.snapshotTime })
        if (params?.cursor && state.gate) await state.gate
        return {
          lines: page,
          nextCursor,
          snapshotTime: '2026-10-25T00:00:00.000Z',
          linesAvailableFrom: '2026-09-15T00:00:00.000Z',
        }
      },
    ),
  }
})

function line(overrides: Partial<InferenceBillingLine> = {}): InferenceBillingLine {
  return {
    id: 'ln_1',
    kind: 'request',
    deploymentId: 'dep_1',
    requestId: 'req_1',
    cycleId: 'cyc_1',
    jobId: null,
    costCny: 1.5,
    isColdStart: false,
    forwardPassSeconds: 0.4,
    coldStartSeconds: 0,
    activeSeconds: 0.4,
    idleSeconds: 0,
    grantSources: [],
    billedAt: '2026-10-01T00:00:00.000Z',
    ...overrides,
  }
}

const FIXTURES = [
  line({ id: 'ln_c1', kind: 'occupancy_cycle', requestId: null }),
  line({ id: 'ln_c2', kind: 'occupancy_cycle', requestId: null }),
  line({ id: 'ln_c3', kind: 'occupancy_cycle', requestId: null }),
  line({ id: 'ln_r1' }),
  line({ id: 'ln_r2' }),
  line({ id: 'ln_r3' }),
]

const mounted: Array<() => void> = []

function mount() {
  const qc = makeQueryClient()
  const { result, unmount } = renderHook(
    () => useInferenceLines('2026-10-01', '2026-10-31'),
    withQueryClient(qc),
  )
  mounted.push(unmount)
  return { result, unmount }
}

async function settle() {
  await flush()
  await flushTask()
}

beforeEach(() => {
  state.lines = [...FIXTURES]
  state.pageSize = 2
  state.calls = []
  state.gate = null
  seedOrg()
})

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
  resetOrg()
})

describe('the inference lines walk', () => {
  it('appends the next page on load more', async () => {
    const { result } = mount()
    await settle()

    expect(result.current.lines.map((l) => l.id)).toEqual(['ln_c1', 'ln_c2'])
    expect(result.current.nextCursor).toBe('ln_c2')

    await act(async () => {
      await result.current.loadMore()
    })
    await settle()

    expect(result.current.lines.map((l) => l.id)).toEqual(['ln_c1', 'ln_c2', 'ln_c3', 'ln_r1'])
    expect(result.current.nextCursor).toBe('ln_r1')
  })

  it('echoes the snapshot back so the walk keeps one upper bound', async () => {
    const { result } = mount()
    await settle()

    await act(async () => {
      await result.current.loadMore()
    })
    await settle()

    const walked = state.calls.find((c) => c.cursor)
    expect(walked?.cursor).toBe('ln_c2')
    expect(walked?.snapshotTime).toBe('2026-10-25T00:00:00.000Z')
  })

  it('drops a page whose walk changed under it — another filter never lands under this header', async () => {
    const { result } = mount()
    await settle()
    expect(result.current.lines.map((l) => l.id)).toEqual(['ln_c1', 'ln_c2'])

    const gate = Promise.withResolvers<void>()
    state.gate = gate.promise
    let pending: Promise<void> | undefined
    await act(async () => {
      pending = result.current.loadMore()
    })
    await flush()

    await act(async () => {
      result.current.setKindFilter('request')
    })
    await settle()

    expect(result.current.lines.map((l) => l.id)).toEqual(['ln_r1', 'ln_r2'])
    expect(result.current.nextCursor).toBe('ln_r2')

    await act(async () => {
      gate.resolve()
      await pending
    })
    await settle()

    expect(result.current.lines.map((l) => l.id)).toEqual(['ln_r1', 'ln_r2'])
    expect(result.current.lines.every((l) => l.kind === 'request')).toBe(true)
    expect(result.current.nextCursor).toBe('ln_r2')
  })
})
