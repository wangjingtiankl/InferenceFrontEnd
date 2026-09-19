import type { Locale } from '@/i18n/config'

/**
 * Approximate FX footnote — 1 CNY ≈ $0.14. For display only, not for settlement.
 */
export function priceFootnote(locale: Locale = 'zh'): string {
  return locale === 'en' ? '1 CNY ≈ $0.14 · Estimate only' : '1 CNY ≈ $0.14 · 报价为估算'
}

export function fmtCnyPerSec(v: number, locale: Locale = 'zh'): string {
  if (!Number.isFinite(v)) return '—'
  try {
    return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'zh-CN', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol', useGrouping: false }).format(v) + '/s'
  } catch {
    return `¥${v.toFixed(2)}/s`
  }
}
export function fmtUsdPerSec(v: number, locale: Locale = 'zh'): string {
  if (!Number.isFinite(v)) return '—'
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', useGrouping: false }).format(v) + '/s'
  } catch {
    return `$${v.toFixed(2)}/s`
  }
}
export function fmtCny(v: number, locale: Locale = 'zh'): string {
  if (!Number.isFinite(v)) return '—'
  try {
    return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'zh-CN', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }).format(v)
  } catch {
    return `¥${v.toFixed(2)}`
  }
}
