// Injected by vite.config.ts define — seeded demo gateway key when VITE_MOCK is on ('' otherwise).
declare const __MOCK_DEMO_KEY__: string | undefined

export const MOCK_DEMO_KEY = typeof __MOCK_DEMO_KEY__ === 'string' ? __MOCK_DEMO_KEY__ : ''

/** Backend messages may already embed the code prefix — never show "X: X: …". */
export function errText(code: string, message: string): string {
  return message.startsWith(`${code}: `) ? message : `${code}: ${message}`
}

export type ModelRoute = 'chat' | 'completions' | 'embeddings' | 'messages'

export const ROUTE_PATH: Record<string, string> = {
  chat: '/v1/chat/completions',
  completions: '/v1/completions',
  embeddings: '/v1/embeddings',
  messages: '/v1/messages',
}

export function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, n))
}
