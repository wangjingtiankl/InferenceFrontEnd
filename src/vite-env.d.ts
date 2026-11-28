/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string
  readonly VITE_MOCK?: string
  readonly VITE_AUTH_CLOSED?: string
  readonly VITE_REGISTRATION_CLOSED?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare const __BUILD_ID__: string | undefined
