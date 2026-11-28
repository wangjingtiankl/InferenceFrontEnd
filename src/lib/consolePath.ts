import { isPublicPath } from './publicLocale'

export function toConsolePath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const path = raw.trim()
  if (!/^\/[^\s\\]*$/.test(path) || path.startsWith('//')) return null
  return path
}

export function toPublicPath(raw: unknown): string | null {
  const path = toConsolePath(raw)
  if (path === null) return null
  const pathname = path.split(/[?#]/, 1)[0] ?? '/'
  return isPublicPath(pathname) ? path : null
}
