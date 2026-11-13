// The purchase promise of a deployment row (ADR-0052 / #47).
//
// A deployment row no longer describes a machine — it describes what the
// tenant BOUGHT: the declared spec the quote was solved for, and the window
// the package covers. TWO ARMS publish that spec (ADR-0084): a token endpoint
// freezes (speed, context, concurrency), a speech endpoint (RTF,
// concurrency). `speedRtf` versus `speedTps` is the discriminant.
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
  if (!('peakConcurrency' in raw)) return null
  const peakConcurrency = Number(raw.peakConcurrency)
  if (!Number.isFinite(peakConcurrency)) return null
  if ('speedRtf' in raw) {
    const speedRtf = Number(raw.speedRtf)
    if (!Number.isFinite(speedRtf)) return null
    return { speedRtf, peakConcurrency }
  }
  if (!('speedTps' in raw) || !('contextLength' in raw)) return null
  const speedTps = Number(raw.speedTps)
  const contextLength = Number(raw.contextLength)
  if (!Number.isFinite(speedTps) || !Number.isFinite(contextLength)) return null
  return { speedTps, contextLength, peakConcurrency }
}

/** The promise in one line — "128 tok/s · 8192 ctx · 8×" (token arm) or
 *  "2× RTF · 4×" (speech arm: real-time factor per stream, streams). */
export function formatDeclaredSpec(spec: DeclaredSpec): string {
  if ('speedRtf' in spec) return `${spec.speedRtf}× RTF · ${spec.peakConcurrency}×`
  return `${spec.speedTps} tok/s · ${spec.contextLength} ctx · ${spec.peakConcurrency}×`
}
