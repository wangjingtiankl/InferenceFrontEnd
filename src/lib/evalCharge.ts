import type { EvalRun } from '@/types/api'

export function isPartiallyChargedEvalRun(run: Pick<EvalRun, 'state' | 'chargedCny'>): boolean {
  return run.state === 'failed' && run.chargedCny !== null && run.chargedCny > 0
}
