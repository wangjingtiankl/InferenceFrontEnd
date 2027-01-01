import type { Locale } from '@/i18n/config'


export function formatPrice(cny: number, opts?: { locale?: Locale }): string {
  if (!Number.isFinite(cny)) return '—'
  const locale = opts?.locale ?? 'zh'
  const maximumFractionDigits = Math.abs(cny) > 0 && Math.abs(cny) < 1 ? 4 : 2
  try {
    return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'zh-CN', {
      style: 'currency',
      currency: 'CNY',
      currencyDisplay: 'narrowSymbol',
      maximumFractionDigits,
    }).format(cny)
  } catch {
    return `¥${cny.toFixed(maximumFractionDigits)}`
  }
}

export function formatScore(value: number): string {
  if (!Number.isFinite(value)) return '—'
  const trimmed = value.toFixed(4).replace(/\.?0+$/, '')
  return trimmed === '-0' ? '0' : trimmed
}

export function formatCnyWhole(cny: number, opts?: { locale?: Locale }): string {
  return formatPrice(Math.round(cny), opts).replace(/\.00$/, '')
}

export function formatCount(n: number, locale: Locale = 'zh'): string {
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString(locale === 'en' ? 'en-US' : 'zh-CN')
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${BYTE_UNITS[unit]!}`
}

export function formatJsonCompact(value: object): string {
  return JSON.stringify(value)
}

export function formatJsonPretty(value: unknown): string {
  return JSON.stringify(value, null, 2)
}
