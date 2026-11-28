import { create } from 'zustand'
import i18n, { initialLocale } from '@/i18n'
import { LOCALE_KEY, SUPPORTED_LOCALES, type Locale } from '@/i18n/config'

type LocaleState = {
  locale: Locale
  setLocale: (l: Locale) => void
  applyLocale: (l: Locale) => void
}

export const useLocale = create<LocaleState>((set, get) => {
  const sync = (locale: Locale, persist: boolean) => {
    if (!(SUPPORTED_LOCALES as readonly string[]).includes(locale)) return
    const prev = get().locale
    try {
      if (persist && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(LOCALE_KEY, locale)
      }
    } catch {
    }
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = locale
    }
    set({ locale })
    i18n.changeLanguage(locale).catch((err) => {
      console.error('[i18n] changeLanguage failed', err)
      try {
        if (persist && typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(LOCALE_KEY, prev)
        }
      } catch {}
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = prev
      }
      set({ locale: prev })
    })
  }
  return {
    locale: initialLocale,
    setLocale: (locale) => sync(locale, true),
    applyLocale: (locale) => sync(locale, false),
  }
})
