import type { Locale } from '@/i18n/config'

/**
 * Formatters — prices/counts. Dates are in @/lib/unwrap (locale-aware) for historical reasons.
 * Use these instead of ad-hoc Intl / toLocaleString / template literals.
 */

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
