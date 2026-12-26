import type { Locale } from '@/i18n/config'

export const PUBLIC_PATHS = ['/', '/login', '/register', '/privacy', '/terms', '/docs', '/calculator'] as const

export const EN_PREFIX = '/en'

export function isEnPublicPath(pathname: string): boolean {
  return pathname === EN_PREFIX || pathname.startsWith(`${EN_PREFIX}/`)
}

export function isPublicPath(pathname: string): boolean {
  const path = isEnPublicPath(pathname) ? toZhPath(pathname) : pathname
  return (PUBLIC_PATHS as readonly string[]).includes(path)
}

export function urlLocale(pathname: string): Locale | null {
  return isEnPublicPath(pathname) ? 'en' : null
}

export function toEnPath(pathname: string): string {
  return pathname === '/' ? EN_PREFIX : `${EN_PREFIX}${pathname}`
}

export function toZhPath(pathname: string): string {
  return pathname === EN_PREFIX ? '/' : pathname.slice(EN_PREFIX.length)
}

export function enRedirectTarget(pathname: string, search = '', hash = ''): string | null {
  if (!isEnPublicPath(pathname)) return null
  const target = toZhPath(pathname)
  if (!/^\/[^\s\\]*$/.test(target) || target.startsWith('//')) return null
  if (/^\/(?:%2f|%5c)/i.test(target)) return null
  const full = `${target}${search}${hash}`
  return /[\s\\]/.test(full) ? null : full
}

export function localizedPublicPath(currentPathname: string, target: string): string {
  if (!(PUBLIC_PATHS as readonly string[]).includes(target)) return target
  return isEnPublicPath(currentPathname) ? toEnPath(target) : target
}
