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

/** Build identity — vite `define` injects SOURCE_COMMIT (git sha) or 'dev';
 *  surfaced in the console footer and on every client-event report. */
declare const __BUILD_ID__: string | undefined
