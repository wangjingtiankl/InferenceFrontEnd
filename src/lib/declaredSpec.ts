// The purchase promise of a deployment row (ADR-0052 / #47).
//
// A deployment row no longer describes a machine — it describes what the
// tenant BOUGHT: the declared spec (speed / context / concurrency) the quote
// was solved for, and the window the package covers.
//
// A row bought before #47 carries neither: it predates the promise contract,
// so the console must not invent a promise for it. Such a row is recognised
// here and rendered as a 历史包 badge instead.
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

/** A package row — prepaid, or carrying a reserved window. A metered or
 *  internal row is not a package and promises nothing. */
export function isPackageRow(row: unknown): boolean {
  if (!row || typeof row !== 'object') return false
  const billingMode = 'billingMode' in row ? row.billingMode : undefined
  const reservedUntil = 'reservedUntil' in row ? row.reservedUntil : undefined
  const reservedDuration = 'reservedDuration' in row ? row.reservedDuration : undefined
  return (
    billingMode === 'prepaid' ||
    typeof reservedUntil === 'string' ||
    typeof reservedDuration === 'string'
  )
}

/** A package bought before the promise contract: a package row with no
 *  declared spec. It gets the 历史包 badge, never an invented promise. */
export function isLegacyPackage(row: unknown): boolean {
  return isPackageRow(row) && readDeclaredSpec(row) === null
}

/** The promise in one line — "128 tok/s · 8192 ctx · 8×". */
export function formatDeclaredSpec(spec: DeclaredSpec): string {
  return `${spec.speedTps} tok/s · ${spec.contextLength} ctx · ${spec.peakConcurrency}×`
}
