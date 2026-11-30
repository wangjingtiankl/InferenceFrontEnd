import i18n from 'i18next'
import type { BackendModule } from 'i18next'
import { initReactI18next } from 'react-i18next'
import { resolveInitialLocale, FALLBACK_LOCALE, SUPPORTED_LOCALES } from './config'
import { urlLocale } from '@/lib/publicLocale'

export const initialLocale =
  typeof window !== 'undefined'
    ? (urlLocale(window.location.pathname) ?? resolveInitialLocale())
    : resolveInitialLocale()
if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLocale
}

const localeBackend: BackendModule = {
  type: 'backend',
  read(language, _namespace, callback) {
    const loader =
      language === 'en'
        ? () => import('@/locales/en.json')
        : () => import('@/locales/zh.json')
    loader()
      .then((mod) => callback(null, mod.default as Record<string, unknown>))
      .catch((err) => callback(err instanceof Error ? err : new Error(String(err)), null))
  },
}

export const i18nReady = i18n
  .use(localeBackend)
  .use(initReactI18next)
  .init({
    lng: initialLocale,
    fallbackLng: FALLBACK_LOCALE,
    supportedLngs: [...SUPPORTED_LOCALES],
    interpolation: { escapeValue: false },
    returnNull: false,
    initImmediate: false,
    react: { useSuspense: false },
  })
  .catch((err) => {
    console.error('[i18n] init failed', err)
  })

export default i18n
