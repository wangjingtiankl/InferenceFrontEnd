declare module 'i18next' {
  interface TFunction {
    (key: string, options?: Record<string, unknown>): string
  }
}

export {}
