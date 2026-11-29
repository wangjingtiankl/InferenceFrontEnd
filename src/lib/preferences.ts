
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
let reportingFailure = false

export function onPreferenceStorageFailure(listener: PreferenceFailureListener): () => void {
  failureListeners.add(listener)
  return () => {
    failureListeners.delete(listener)
  }
}

function reportPreferenceFailure(failure: PreferenceStorageFailure): void {
  if (reportingFailure) return
  reportingFailure = true
  try {
    try {
      console.warn(`[prefs] failed to ${failure.operation} preference "${failure.key}"`, failure.error)
    } catch {}
    for (const listener of failureListeners) {
      try {
        listener(failure)
      } catch {
      }
    }
  } finally {
    reportingFailure = false
  }
}

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  return window.localStorage
}

export function readPreference(key: string): string | null {
  try {
    const storage = getLocalStorage()
    return storage ? storage.getItem(key) : null
  } catch (error) {
    reportPreferenceFailure({ operation: 'read', key, error })
    return null
  }
}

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

export function readBooleanPreference(key: string, fallback = false): boolean {
  const raw = readPreference(key)
  if (raw === 'true') return true
  if (raw === 'false') return false
  return fallback
}

export function writeBooleanPreference(key: string, value: boolean): PreferenceWriteResult {
  return writePreference(key, String(value))
}
