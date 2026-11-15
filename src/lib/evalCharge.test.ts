// isPartiallyChargedEvalRun — the eval fee slot's ONE marker (#61; 2026-11-15
// review: the customer-charged-fee surfaces had zero tests, so a regression
// here would turn red nowhere). The marker's meaning: a run that FAILED after
// some of its legs had already drawn was partly charged and the money left
// the wallet — that is the run the billing ledger carries with id:null +
// partiallyCharged:true (GET /billing/eval/charges), and it is the badge both
// eval pages light from this predicate. The boundary pinned hardest below:
// the predicate is `>` not `>=` — a failed run charged exactly 0 has NO
// debit, and lighting "partially charged" on it would be a lie about money.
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
