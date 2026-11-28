import { describe, expect, it } from 'vitest'
import type { EvalRunState } from '@/lib/states'
import type { EvalRun } from '@/types/api'
import { isPartiallyChargedEvalRun } from './evalCharge'

type FeeSlot = Pick<EvalRun, 'state' | 'chargedCny'>

const run = (state: EvalRunState, chargedCny: number | null): FeeSlot => ({ state, chargedCny })

describe('isPartiallyChargedEvalRun', () => {
  it('a failed run that had already drawn (chargedCny > 0) is the partially-charged marker', () => {
    expect(isPartiallyChargedEvalRun(run('failed', 1.5))).toBe(true)
  })

  it('a failed run charged exactly 0 is NOT the marker — > not >=; a zero-debit failure must not light the badge', () => {
    expect(isPartiallyChargedEvalRun(run('failed', 0))).toBe(false)
  })

  it('a failed run with no debit (chargedCny null) is just a failure — nothing to mark', () => {
    expect(isPartiallyChargedEvalRun(run('failed', null))).toBe(false)
  })

  it('non-failed states never carry the marker — a completed run\'s price is its price, not a remainder', () => {
    expect(isPartiallyChargedEvalRun(run('completed', 9.9))).toBe(false)
    expect(isPartiallyChargedEvalRun(run('queued', null))).toBe(false)
    expect(isPartiallyChargedEvalRun(run('running', null))).toBe(false)
  })
})
