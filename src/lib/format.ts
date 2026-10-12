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

/**
 * 取整到「元」的货币显示 —— 给需要屏上自洽的场合（分项之和 == 合计、差额 == 合计 − 包价），
 * 固定 0 位小数。落地页算账钩子与 /calculator 共用，避免两处各自 strip `.00` 漂移。
 */
export function formatCnyWhole(cny: number, opts?: { locale?: Locale }): string {
  return formatPrice(Math.round(cny), opts).replace(/\.00$/, '')
}

export function formatCount(n: number, locale: Locale = 'zh'): string {
  if (!Number.isFinite(n)) return '—'
  try {
    return n.toLocaleString(locale === 'en' ? 'en-US' : 'zh-CN')
  } catch {
    return n.toLocaleString('en-US')
  }
}
