// useUsageRange — draft inputs vs committed range: the three usage queries key
// on `range`, which only moves via handleFetch/handlePreset. Asserts validation
// ordering (empty → selectBothDates, inverted → fromBeforeTo), preset flags,
// and that drafts never leak into the committed key.
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { renderHook, makeQueryClient, withQueryClient, seedOrg, resetOrg, flush } from '@/test/testkit'
import { useUsageRange } from './useUsageRange'
import { toDateInput } from '@/lib/utils'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}))

vi.mock('@/lib/resources/billing', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/resources/billing')>()
  const usage = { usage: { value: 0 } }
  return {
    ...actual,
    fetchInferenceUsage: vi.fn(async () => usage),
    fetchTrainingUsage: vi.fn(async () => usage),
    fetchStorageUsage: vi.fn(async () => usage),
  }
})

function setup() {
  const qc = makeQueryClient()
  return renderHook(() => useUsageRange(), withQueryClient(qc))
}

async function setupFlushed() {
  const hook = setup()
  await flush()
  currentUnmount = hook.unmount
  return hook
}

let currentUnmount: (() => void) | null = null

describe('useUsageRange', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetOrg()
    seedOrg()
  })

  afterEach(() => {
    currentUnmount?.()
    currentUnmount = null
  })

  it('defaults to the last-7-days committed range with the 7d preset active', async () => {
    const { result } = await setupFlushed()
    expect(result.current.isRangeInvalid).toBe(false)
    expect(result.current.isSevenActive).toBe(true)
    expect(result.current.isThirtyActive).toBe(false)
    expect(result.current.range.from).toBe(result.current.from)
    expect(result.current.dateError).toBeNull()
  })

  it('rejects an inverted draft without committing it to range', async () => {
    const { result } = await setupFlushed()
    const committed = result.current.range

    act(() => {
      result.current.setFrom('2026-09-10')
      result.current.setTo('2026-09-01')
    })
    expect(result.current.isRangeInvalid).toBe(true)

    act(() => {
      result.current.handleFetch()
    })
    await flush()
    expect(result.current.dateError).toBe('billing.fromBeforeTo')
    expect(result.current.range).toBe(committed)
    expect(result.current.lastFetchedAt).toBeNull()
  })

  it('rejects an empty draft with the selectBothDates error', async () => {
    const { result } = await setupFlushed()
    act(() => {
      result.current.setFrom('')
    })

    act(() => {
      result.current.handleFetch()
    })
    await flush()
    expect(result.current.dateError).toBe('billing.selectBothDates')
  })

  it('commits a valid draft and stamps lastFetchedAt', async () => {
    const { result } = await setupFlushed()
    act(() => {
      result.current.setFrom('2026-09-01')
      result.current.setTo('2026-09-10')
    })

    act(() => {
      result.current.handleFetch()
    })
    await flush()
    expect(result.current.dateError).toBeNull()
    expect(result.current.range).toEqual({ from: '2026-09-01', to: '2026-09-10' })
    expect(result.current.lastFetchedAt).toBeInstanceOf(Date)
  })

  it('handlePreset(30) commits and activates the 30d flag', async () => {
    const { result } = await setupFlushed()

    act(() => {
      result.current.handlePreset(30)
    })
    await flush()
    const expectedFrom = toDateInput(new Date(Date.now() - 30 * 864e5).toISOString())
    const expectedTo = toDateInput(new Date().toISOString())
    expect(result.current.range).toEqual({ from: expectedFrom, to: expectedTo })
    expect(result.current.from).toBe(expectedFrom)
    expect(result.current.isThirtyActive).toBe(true)
    expect(result.current.isSevenActive).toBe(false)
    expect(result.current.dateError).toBeNull()
  })
})
