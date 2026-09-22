import { ApiError } from '@/lib/api'

export type HumanizedAuthError = {
  message: string
  debugCode?: string
  field?: 'email' | 'password' | 'phone'
}

type TranslateFn = (key: string, opts?: Record<string, unknown>) => string

/**
 * Map ApiError domain codes and HTTP status to operator-friendly copy.
 * Keeps raw code for <details> debug, never leaks code:message as primary UI.
 * If `t` is supplied (from useTranslation), returns translated messages;
 * otherwise falls back to English (backward compatible for tests / non-i18n callers).
 */
export function humanizeAuthError(error: unknown, fallback: string, t?: TranslateFn): HumanizedAuthError {
  const translate = t as unknown as (k: string, o?: Record<string, unknown>) => string | undefined
  const tr = (key: string, fallbackEn: string, opts?: Record<string, unknown>) => {
    if (translate) {
      const v = translate(key, opts)
      // i18next returns key itself when missing; fall back to English then
      if (v && v !== key) return v
    }
    if (opts && fallbackEn.includes('{{')) {
      // simple mustache fallback without i18next (e.g. plural interpolation)
      let out = fallbackEn
      for (const [k, val] of Object.entries(opts)) out = out.replaceAll(`{{${k}}}`, String(val))
      return out
    }
    return fallbackEn
  }

  if (error instanceof ApiError) {
    const code = error.code ?? ''
    const status = error.status
    const rawMsg = error.message ?? ''

    const debugCode = code ? `${code}: ${rawMsg}` : undefined

    // Phone-OTP codes — matched before the generic 401/400 branches below
    // (INVALID_OTP is a 401, INVALID_PHONE a 400) so the copy talks about
    // the code/phone, not email+password.
    if (code.includes('OTP_RATE_LIMITED') || code.includes('OTP_ATTEMPTS_EXCEEDED')) {
      const retry = error.retryAfter
      if (typeof retry === 'number' && retry > 0) {
        const s = Math.ceil(retry)
        return {
          message: tr('auth.errors.rateLimitedRetry', `Too many attempts. Try again in ${s} second${s === 1 ? '' : 's'}.`, { s, plural: s === 1 ? '' : 's' }),
          debugCode,
        }
      }
      return { message: tr('auth.errors.rateLimited', 'Too many attempts. Please wait a moment and try again.'), debugCode }
    }
    if (code.includes('INVALID_OTP') || code.includes('OTP_EXPIRED')) {
      return { message: tr('auth.errors.invalidCode', 'The code is incorrect or expired. Request a new one.'), debugCode }
    }
    if (code.includes('USER_NOT_FOUND')) {
      return {
        message: tr('auth.errors.phoneNotRegistered', 'No account for this phone. Please sign up first.'),
        debugCode,
        field: 'phone',
      }
    }
    if (code.includes('PHONE_TAKEN')) {
      return { message: tr('auth.errors.phoneTaken', 'This phone is already registered. Try signing in.'), debugCode, field: 'phone' }
    }
    if (code.includes('INVALID_PHONE')) {
      return { message: tr('auth.errors.invalidPhone', 'Enter a valid phone number.'), debugCode, field: 'phone' }
    }
    if (code.includes('SMS_PROVIDER_ERROR') || code.includes('SMS_NOT_CONFIGURED')) {
      return { message: tr('auth.errors.smsUnavailable', 'SMS delivery is unavailable right now. Please try again later.'), debugCode }
    }

    if (code.includes('rate_limited') || code.includes('too_many') || status === 429) {
      const retry = error.retryAfter
      if (typeof retry === 'number' && retry > 0) {
        const s = Math.ceil(retry)
        return {
          message: tr('auth.errors.rateLimitedRetry', `Too many attempts. Try again in ${s} second${s === 1 ? '' : 's'}.`, { s, plural: s === 1 ? '' : 's' }),
          debugCode,
        }
      }
      return { message: tr('auth.errors.rateLimited', 'Too many attempts. Please wait a moment and try again.'), debugCode }
    }

    if (
      code.includes('invalid_credentials') ||
      code.includes('unauthorized') ||
      code.includes('UNAUTHENTICATED') ||
      status === 401
    ) {
      return {
        message: tr('auth.errors.invalidCredentials', 'Email or password is incorrect. Try again or create an account.'),
        debugCode,
      }
    }

    if (code.includes('already_exists') || code.includes('conflict') || status === 409) {
      return {
        message: tr('auth.errors.alreadyExists', 'An account with that email already exists. Try signing in instead.'),
        debugCode,
        field: 'email',
      }
    }

    if (code.includes('invalid_argument') || code.includes('validation') || status === 400) {
      const lower = rawMsg.toLowerCase()
      if (lower.includes('email')) {
        return { message: tr('auth.errors.checkEmailPassword', 'Please check your email and password and try again.'), debugCode, field: 'email' }
      }
      if (lower.includes('password')) {
        return { message: tr('auth.errors.checkEmailPassword', 'Please check your email and password and try again.'), debugCode, field: 'password' }
      }
      return { message: tr('auth.errors.checkEmailPassword', 'Please check your email and password and try again.'), debugCode }
    }

    if (status === 422) {
      return { message: tr('auth.errors.checkDetails', 'Please check your details and try again.'), debugCode }
    }

    if (status >= 500) {
      return { message: tr('auth.errors.serverError', 'Something went wrong on our side. Please try again in a moment.'), debugCode }
    }

    if (rawMsg && rawMsg.length < 120 && !rawMsg.includes(':')) {
      return { message: fallback, debugCode }
    }
    if (rawMsg) {
      return { message: fallback, debugCode }
    }
    return { message: fallback, debugCode }
  }

  if (error instanceof Error) {
    const msg = error.message ?? ''
    const lower = msg.toLowerCase()
    if (
      lower.includes('failed to fetch') ||
      lower.includes('networkerror') ||
      lower.includes('load failed') ||
      lower.includes('network') ||
      lower.includes('cannot reach')
    ) {
      return { message: tr('auth.errors.networkError', 'Cannot reach the console. Check your connection and try again.'), debugCode: msg }
    }
    if (msg) return { message: msg }
    return { message: fallback }
  }

  return { message: fallback }
}
