import zh from '@/locales/zh.json'

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: { translation: typeof zh }
  }
  // Allow dynamic keys (NAV_ITEMS, derivedVersion etc.) while keeping autocomplete for known keys.
  // Strict key checking is enforced via locale.test parity, not TS, to support runtime defaultValue fallbacks.
  interface TFunction {
    (key: string, options?: Record<string, unknown>): string
  }
}
