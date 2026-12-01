import { SK } from '@/lib/storageKeys'

export const LOCALE_KEY = SK.locale
export const SUPPORTED_LOCALES = ['zh', 'en'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]
export const FALLBACK_LOCALE: Locale = 'zh'

export function resolveInitialLocale(): Locale {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LOCALE_KEY)
      if (saved && (SUPPORTED_LOCALES as readonly string[]).includes(saved)) return saved as Locale
    }
  } catch {
  }
  return FALLBACK_LOCALE
}
