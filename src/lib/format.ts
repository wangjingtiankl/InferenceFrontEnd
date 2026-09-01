import type { Locale } from '@/i18n/config'

/**
 * Formatters — prices/counts. Dates are in @/lib/unwrap (locale-aware) for historical reasons.
 * Use these instead of ad-hoc Intl / toLocaleString / template literals.
 * @deprecated formatDate/formatDateTime wrappers remain for backwards compat; prefer formatDateLocale in unwrap
 */

export function formatDate(iso: string | number | Date): string {
  try {
    const d = typeof iso === 'string' || typeof iso === 'number' ? new Date(iso) : iso
    if (Number.isNaN(d.getTime())) return String(iso)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
  } catch {
    return String(iso)
  }
}

export function formatDateTime(iso: string): string {
  return formatDate(iso)
}

export function formatPrice(cny: number, opts?: { per?: string; locale?: Locale }): string {
  if (!Number.isFinite(cny)) return '—'
  const locale = opts?.locale ?? 'zh'
  try {
    const fmt = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'zh-CN', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }).format(cny)
    return opts?.per ? `${fmt}/${opts.per}` : fmt
  } catch {
    const base = `¥${cny.toFixed(2)}`
    return opts?.per ? `${base}/${opts.per}` : base
  }
}

export function formatCount(n: number, locale: Locale = 'zh'): string {
  if (!Number.isFinite(n)) return '—'
  try {
    return n.toLocaleString(locale === 'en' ? 'en-US' : 'zh-CN')
  } catch {
    return n.toLocaleString('en-US')
  }
}

export function formatTokens(n: number): string {
  if (!Number.isFinite(n)) return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}
