import { create } from 'zustand'
import i18n, { initialLocale } from '@/i18n'
import { LOCALE_KEY, SUPPORTED_LOCALES, type Locale } from '@/i18n/config'

type LocaleState = {
  locale: Locale
  setLocale: (l: Locale) => void
}

export const useLocale = create<LocaleState>((set, get) => ({
  locale: initialLocale,
  setLocale: (locale) => {
    if (!(SUPPORTED_LOCALES as readonly string[]).includes(locale)) return
    const prev = get().locale
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(LOCALE_KEY, locale)
      }
    } catch {
      // ignore
    }
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = locale
    }
    // optimistic update, revert on failure to stay in sync with i18next
    set({ locale })
    i18n.changeLanguage(locale).catch((err) => {
      console.error('[i18n] changeLanguage failed', err)
      // revert store + DOM + storage to previous locale
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(LOCALE_KEY, prev)
        }
      } catch {}
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = prev
      }
      set({ locale: prev })
    })
  },
}))
