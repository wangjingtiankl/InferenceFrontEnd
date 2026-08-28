import { ApiError } from '@/lib/api'

export type HumanizedAuthError = {
  message: string
  debugCode?: string
  field?: 'email' | 'password'
}

/**
 * Map ApiError domain codes and HTTP status to operator-friendly copy.
 * Keeps raw code for <details> debug, never leaks code:message as primary UI.
 */
export function humanizeAuthError(error: unknown, fallback: string): HumanizedAuthError {
  if (error instanceof ApiError) {
    const code = error.code ?? ''
    const status = error.status
    const rawMsg = error.message ?? ''

    // Keep debug for collapsed details; never show as primary
    const debugCode = code ? `${code}: ${rawMsg}` : undefined

    // Network-like via status 0 or fetch TypeError would not be ApiError; handled below
    // 429 rate limited — respect Retry-After if present
    if (code.includes('rate_limited') || code.includes('too_many') || status === 429) {
      const retry = error.retryAfter
      if (typeof retry === 'number' && retry > 0) {
        const s = Math.ceil(retry)
        return { message: `Too many attempts. Try again in ${s} second${s === 1 ? '' : 's'}.`, debugCode }
      }
      return { message: 'Too many attempts. Please wait a moment and try again.', debugCode }
    }

    // 401 / invalid credentials — most common login failure
    if (
      code.includes('invalid_credentials') ||
      code.includes('unauthorized') ||
      code.includes('UNAUTHENTICATED') ||
      status === 401
    ) {
      return {
        message: 'Email or password is incorrect. Try again or create an account.',
        debugCode,
      }
    }

    // 409 conflict — email already exists (register)
    if (code.includes('already_exists') || code.includes('conflict') || status === 409) {
      return {
        message: 'An account with that email already exists. Try signing in instead.',
        debugCode,
        field: 'email',
      }
    }

    // 400 validation — invalid email format, weak password, etc.
    if (code.includes('invalid_argument') || code.includes('validation') || status === 400) {
      // Prefer server message if it already reads human; otherwise generic
      const lower = rawMsg.toLowerCase()
      if (lower.includes('email')) {
        return { message: rawMsg, debugCode, field: 'email' }
      }
      if (lower.includes('password')) {
        return { message: rawMsg, debugCode, field: 'password' }
      }
      return { message: rawMsg || 'Please check your email and password and try again.', debugCode }
    }

    // 422 unprocessable — similar to 400
    if (status === 422) {
      return { message: rawMsg || 'Please check your details and try again.', debugCode }
    }

    // 5xx — server side
    if (status >= 500) {
      return { message: 'Something went wrong on our side. Please try again in a moment.', debugCode }
    }

    // Fallback to server message if human-ish, else generic
    if (rawMsg && rawMsg.length < 120 && !rawMsg.includes(':')) {
      return { message: rawMsg, debugCode }
    }
    if (rawMsg) {
      return { message: rawMsg, debugCode }
    }
    return { message: fallback, debugCode }
  }

  if (error instanceof Error) {
    const msg = error.message ?? ''
    const lower = msg.toLowerCase()
    // Network / fetch failures
    if (
      lower.includes('failed to fetch') ||
      lower.includes('networkerror') ||
      lower.includes('load failed') ||
      lower.includes('network') ||
      lower.includes('cannot reach')
    ) {
      return { message: 'Cannot reach the console. Check your connection and try again.', debugCode: msg }
    }
    if (msg) return { message: msg }
    return { message: fallback }
  }

  return { message: fallback }
}
