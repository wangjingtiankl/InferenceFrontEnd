import i18n from 'i18next'
import type { BackendModule } from 'i18next'
import { initReactI18next } from 'react-i18next'
import { resolveInitialLocale, SUPPORTED_LOCALES } from './config'
import { urlLocale } from '@/lib/publicLocale'

export const initialLocale =
  typeof window !== 'undefined'
    ? (urlLocale(window.location.pathname) ?? resolveInitialLocale())
    : resolveInitialLocale()
if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLocale
}

function mergeLocale(
  base: Record<string, unknown>,
  overlay: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base }
  for (const [key, val] of Object.entries(overlay)) {
    const prev = out[key]
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      prev &&
      typeof prev === 'object' &&
      !Array.isArray(prev)
    ) {
      out[key] = mergeLocale(prev as Record<string, unknown>, val as Record<string, unknown>)
    } else {
      out[key] = val
    }
  }
  return out
}

const localeBackend: BackendModule = {
  type: 'backend',
  init() {},
  read(language, _namespace, callback) {
    const loader =
      language === 'en'
        ? () => Promise.all([import('@/locales/en.json'), import('@/locales/consoleUx.en.json')])
        : () => Promise.all([import('@/locales/zh.json'), import('@/locales/consoleUx.zh.json')])
    loader()
      .then(([baseMod, uxMod]) =>
        callback(
          null,
          mergeLocale(
            baseMod.default as Record<string, unknown>,
            uxMod.default as Record<string, unknown>,
          ),
        ),
      )
      .catch((err) => callback(err instanceof Error ? err : new Error(String(err)), null))
  },
}

export const i18nReady = i18n
  .use(localeBackend)
  .use(initReactI18next)
  .init({
    lng: initialLocale,
    fallbackLng: false,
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
