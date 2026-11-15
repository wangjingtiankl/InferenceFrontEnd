// The probe poll policy — the fix-history suite. The three-branch
// refetchInterval (page-active → cadence; off-page actives → self-drive;
// failed-never-produced → retry, never an authoritative 0) was born on the
// training side, hand-copied to the deployments page, and the same patch then
// had to land on BOTH files in one commit. The owner is useStateCountProbes;
// this suite pins the policy in ONE place so the next fix lands once.
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { QueryClient } from '@tanstack/react-query'
import { flush, makeQueryClient, renderHook, resetOrg, seedOrg, withQueryClient } from '@/test/testkit'
import { useStateCountProbes } from './useStateCountProbes'
import type { StateCountProbesArgs } from './useStateCountProbes'

const POLL_MS = 5000

type TestState = 'queued' | 'failed'
type TestRow = { state?: unknown }

/** One answer per probe state; 'reject' makes every read of that state fail. */
let probeAnswers: Record<TestState, number | 'reject'> = { queued: 0, failed: 0 }
let probeCalls: Record<TestState, number> = { queued: 0, failed: 0 }

function fetchStateTotal(_orgId: string, s: TestState): Promise<{ total: number }> {
  probeCalls[s] += 1
  const answer = probeAnswers[s]
  if (answer === 'reject') return Promise.reject(new Error('probe down'))
  return Promise.resolve({ total: answer })
}

function probeArgs(overrides: Partial<StateCountProbesArgs<TestState, TestRow>> = {}): StateCountProbesArgs<TestState, TestRow> {
  return {
    // 'queued' keeps the client polling; 'failed' does not — one of each role.
    states: ['queued', 'failed'] as const,
    pollableStates: ['queued'] as const,
    rows: [],
    rowPollable: (r: TestRow) => r.state === 'queued',
    listIsError: false,
    stateTotalKey: (s: TestState) => (orgId: string | null) => ['probe', orgId, s] as const,
    fetchStateTotal,
    pollMs: POLL_MS,
    ...overrides,
  }
}

const mounted: Array<() => void> = []

function mount(overrides: Partial<StateCountProbesArgs<TestState, TestRow>> = {}, client?: QueryClient) {
  const qc = client ?? makeQueryClient()
  const { result, unmount } = renderHook(() => useStateCountProbes(probeArgs(overrides)), withQueryClient(qc))
  // Idempotent: a test that unmounts an early mount itself (the remount suite
  // does) must not have afterEach unmount the same root a second time.
  let done = false
  const once = () => {
    if (!done) {
      done = true
      unmount()
    }
  }
  mounted.push(once)
  return { result, unmount: once, qc }
}

async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0)
  })
  await flush()
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  probeAnswers = { queued: 0, failed: 0 }
  probeCalls = { queued: 0, failed: 0 }
  seedOrg()
})

afterEach(() => {
  // Unmount FIRST: a still-mounted hook keeps its org-scoped queries alive.
  for (const unmount of mounted.splice(0)) unmount()
  resetOrg()
  vi.useRealTimers()
})

describe('the probe poll policy', () => {
  it('rides the cadence while the page shows active rows', async () => {
    const { result } = mount({ rows: [{ state: 'queued' }] })
    await settle()

    expect(result.current.isPolling).toBe(true)
    // One probe read per state, then one more per cadence window.
    expect(probeCalls.queued).toBe(1)
    expect(probeCalls.failed).toBe(1)

    await advance(POLL_MS)
    expect(probeCalls.queued).toBe(2)
    expect(probeCalls.failed).toBe(2)

    await advance(POLL_MS)
    expect(probeCalls.queued).toBe(3)
  })

  it('settles when nothing is active anywhere', async () => {
    const { result } = mount()
    await settle()

    expect(result.current.isPolling).toBe(false)
    expect(probeCalls.queued).toBe(1)

    // All zeros, no errors, no actives — the probes must NOT keep the wire warm.
    await advance(POLL_MS)
    await advance(POLL_MS)
    expect(probeCalls.queued).toBe(1)
    expect(probeCalls.failed).toBe(1)
  })

  it('self-drives while a pollable-state probe reports a nonzero total', async () => {
    // The page shows nothing, yet the org holds 2 queued jobs the page cannot
    // see — the probes poll on their own and the counts read the probe.
    probeAnswers = { queued: 2, failed: 0 }
    const { result } = mount()
    await settle()

    expect(result.current.isPolling).toBe(false)
    expect(result.current.stateCounts.queued).toBe(2)
    expect(result.current.stateCounts.failed).toBe(0)

    await advance(POLL_MS)
    expect(probeCalls.queued).toBe(2)
    expect(probeCalls.failed).toBe(2)
  })

  it('retries a probe that failed before producing data — never an authoritative 0', async () => {
    probeAnswers = { queued: 0, failed: 'reject' }
    const { result } = mount()
    await settle()
    await advance(2000) // the retry backoff, then the retry — also rejected

    expect(result.current.stateCounts.failed).toBe(0)

    const before = probeCalls.failed
    await advance(POLL_MS)
    expect(probeCalls.failed).toBeGreaterThan(before)
    // Still the transient page fallback, not a settled 0.
    expect(result.current.stateCounts.failed).toBe(0)
  })

  it('keeps last-good probe data when a later refetch fails — the error does not loop', async () => {
    probeAnswers = { queued: 0, failed: 1 }
    const qc = makeQueryClient()
    const first = mount({}, qc)
    await settle()
    expect(first.result.current.stateCounts.failed).toBe(1)
    first.unmount()

    probeAnswers = { queued: 0, failed: 'reject' }
    const second = mount({}, qc)
    await settle()
    await advance(2000) // the remount refetch, its backoff, its retry — all rejected

    // The error carries last-good data → the branch stays false → no loop,
    // and the count keeps the probe's last-good total, not the page fallback.
    expect(second.result.current.stateCounts.failed).toBe(1)

    const before = probeCalls.failed
    await advance(POLL_MS)
    await advance(POLL_MS)
    expect(probeCalls.failed).toBe(before)
  })

  it('a failed main list never reads as LIVE — the guard rides the list, not the rows', async () => {
    const { result } = mount({ rows: [{ state: 'queued' }], listIsError: true })
    await settle()

    // The rows say active, but the list itself failed → idle, and the probes
    // settle (nothing outstanding, no probe error).
    expect(result.current.isPolling).toBe(false)
    expect(probeCalls.queued).toBe(1)

    await advance(POLL_MS)
    expect(probeCalls.queued).toBe(1)
  })

  it('the counts carry exactly the state keys — a rowless unknown state never leaks', async () => {
    const { result } = mount()
    await settle()

    expect(Object.keys(result.current.stateCounts).sort()).toEqual(['failed', 'queued'])
  })
})
