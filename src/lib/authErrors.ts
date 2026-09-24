import type { TranslateFn } from '@/lib/api'
import { explainError } from '@/lib/error-taxonomy'

export type HumanizedAuthError = {
  message: string
  debugCode?: string
  field?: 'email' | 'password' | 'phone'
}

/**
 * Map ApiError domain codes and HTTP status to operator-friendly copy.
 * Auth-surface adapter over the one error taxonomy (src/lib/error-taxonomy.ts,
 * scope 'auth'): keeps raw code for <details> debug, never leaks code:message as
 * primary UI. If `t` is supplied (from useTranslation), returns translated
 * messages; otherwise falls back to English (backward compatible for tests /
 * non-i18n callers).
 */
export function humanizeAuthError(error: unknown, fallback: string, t?: TranslateFn): HumanizedAuthError {
  const x = explainError(error, { scope: 'auth', fallback, t })
  return { message: x.message, debugCode: x.debugCode, field: x.field }
}
