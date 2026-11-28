// Best-effort client preference persistence policy.
//
// UI preferences (such as deploy wizard expert mode) are convenience state:
// a blocked, private-mode, or quota-exhausted localStorage must NEVER throw
// or interrupt the workflow. At the same time, silent empty `catch` blocks hide
// storage failures from developers and diagnostics. This module centralizes the
// shared read/write policy so every failure stays non-blocking while remaining
// observable via structured console diagnostics and an optional listener seam.

export type PreferenceStorageOperation = 'read' | 'write'

export interface PreferenceStorageFailure {
  operation: PreferenceStorageOperation
  key: string
  error: unknown
}

export type PreferenceWriteResult =
  | { ok: true }
  | { ok: false; error: unknown }

export type PreferenceFailureListener = (failure: PreferenceStorageFailure) => void

const failureListeners = new Set<PreferenceFailureListener>()

/** Subscribe to best-effort preference storage failures (diagnostics & tests). */
export function onPreferenceStorageFailure(listener: PreferenceFailureListener): () => void {
  failureListeners.add(listener)
  return () => {
    failureListeners.delete(listener)
  }
}

function reportPreferenceFailure(failure: PreferenceStorageFailure): void {
  console.warn(`[prefs] failed to ${failure.operation} preference "${failure.key}"`, failure.error)
  for (const listener of failureListeners) {
    try {
      listener(failure)
    } catch {
      // A failing diagnostic observer must never break the caller's workflow.
    }
  }
}

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  return window.localStorage
}

/** Read a string preference from localStorage; returns null and logs on storage error. */
export function readPreference(key: string): string | null {
  try {
    const storage = getLocalStorage()
    return storage ? storage.getItem(key) : null
  } catch (error) {
    reportPreferenceFailure({ operation: 'read', key, error })
    return null
  }
}

/** Persist a string preference best-effort; never throws, reports failures diagnostically. */
export function writePreference(key: string, value: string): PreferenceWriteResult {
  try {
    const storage = getLocalStorage()
    if (!storage) {
      const error = new Error('localStorage is unavailable')
      reportPreferenceFailure({ operation: 'write', key, error })
      return { ok: false, error }
    }
    storage.setItem(key, value)
    return { ok: true }
  } catch (error) {
    reportPreferenceFailure({ operation: 'write', key, error })
    return { ok: false, error }
  }
}

/** Read a boolean preference stored as `'true'` / `'false'`. */
export function readBooleanPreference(key: string, fallback = false): boolean {
  const raw = readPreference(key)
  if (raw === 'true') return true
  if (raw === 'false') return false
  return fallback
}

/** Persist a boolean preference as `'true'` / `'false'` with observable failure diagnostics. */
export function writeBooleanPreference(key: string, value: boolean): PreferenceWriteResult {
  return writePreference(key, String(value))
}
