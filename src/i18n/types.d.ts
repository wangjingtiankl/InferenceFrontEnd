// Allow dynamic keys (NAV_ITEMS, derivedVersion etc.) while keeping autocomplete for known keys.
// Strict key checking is enforced via locale.test parity, not TS, to support runtime defaultValue fallbacks.
// `export {}` keeps this file a module — without it `declare module 'i18next'` would
// REPLACE the module instead of augmenting it.
declare module 'i18next' {
  interface TFunction {
    (key: string, options?: Record<string, unknown>): string
  }
}

export {}
