// The purchase promise of a deployment row (ADR-0052 / #47).
//
// A deployment row no longer describes a machine — it describes what the
// tenant BOUGHT: the declared spec (speed / context / concurrency) the quote
// was solved for, and the window the package covers.
//
// A row bought before #47 carries neither: it predates the promise contract,
// so the console must not invent a promise for it. `toDeploymentView`
// (`src/lib/deploymentView.ts`) classifies such a row; this module only reads
// the promise off a row and formats it.
import type { DeclaredSpec } from '@/types/api'

/** Read the promised spec off a deployment-shaped row (any wire shape).
 *  A row without one — or with a malformed one — yields null: the console
 *  never guesses a promise. */
export function readDeclaredSpec(row: unknown): DeclaredSpec | null {
  if (!row || typeof row !== 'object') return null
  if (!('declaredSpec' in row)) return null
  const raw = row.declaredSpec
  if (!raw || typeof raw !== 'object') return null
  if (!('speedTps' in raw) || !('contextLength' in raw) || !('peakConcurrency' in raw)) return null
  const speedTps = Number(raw.speedTps)
  const contextLength = Number(raw.contextLength)
  const peakConcurrency = Number(raw.peakConcurrency)
  if (!Number.isFinite(speedTps) || !Number.isFinite(contextLength) || !Number.isFinite(peakConcurrency)) return null
  return { speedTps, contextLength, peakConcurrency }
}

/** The promise in one line — "128 tok/s · 8192 ctx · 8×". */
export function formatDeclaredSpec(spec: DeclaredSpec): string {
  return `${spec.speedTps} tok/s · ${spec.contextLength} ctx · ${spec.peakConcurrency}×`
}
