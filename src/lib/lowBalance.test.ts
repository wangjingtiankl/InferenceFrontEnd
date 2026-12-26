import { describe, expect, it } from 'vitest'
import { LOW_BALANCE_CENTS, isLowBalanceCents } from './lowBalance'

describe('LOW_BALANCE_CENTS', () => {
  it('is the unified ¥50 threshold shared by top bar, billing banner and wallet card', () => {
    expect(LOW_BALANCE_CENTS).toBe(5_000)
  })

  it('flags balances below the threshold only', () => {
    expect(isLowBalanceCents(4_999)).toBe(true)
    expect(isLowBalanceCents(3_000)).toBe(true)
    expect(isLowBalanceCents(5_000)).toBe(false)
    expect(isLowBalanceCents(5_001)).toBe(false)
  })

  it('treats unknown balances as not low', () => {
    expect(isLowBalanceCents(null)).toBe(false)
    expect(isLowBalanceCents(undefined)).toBe(false)
  })
})
