// The eval fee slot — ONE amount, ONE wording (#61).
//
// An eval run's price is what the customer was actually charged: a completed
// run's frozen settlement, a failed run's accrued leg debits. It is never the
// measured cost, never the locked quote, and never a per-unit rate — those are
// the platform's own record (#58).
//
// This leaf owns the ONE predicate the console needs to tell a finished run's
// price from a failure's remainder: a run that failed AFTER some of its legs
// had already drawn was partly charged, and the money left the wallet.
import type { EvalRun } from '@/types/api'

/**
 * True when the run failed after some of its legs had already been charged.
 *
 * A failed run with no debit is simply a failure — there is nothing to mark.
 * The marker exists so a customer can tell "this run cost its price" from
 * "this run cost what it had already spent".
 */
export function isPartiallyChargedEvalRun(run: Pick<EvalRun, 'state' | 'chargedCny'>): boolean {
  return run.state === 'failed' && run.chargedCny !== null && run.chargedCny > 0
}
