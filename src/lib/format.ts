import type { Locale } from '@/i18n/config'

/**
 * Formatters — prices/counts. Dates are in @/lib/unwrap (locale-aware) for historical reasons.
 * Use these instead of ad-hoc Intl / toLocaleString / template literals.
 */

export function formatPrice(cny: number, opts?: { locale?: Locale }): string {
  if (!Number.isFinite(cny)) return '—'
  const locale = opts?.locale ?? 'zh'
  try {
    return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'zh-CN', { style: 'currency', currency: 'CNY', currencyDisplay: 'narrowSymbol' }).format(cny)
  } catch {
    return `¥${cny.toFixed(2)}`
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
  return n.toLocaleString(locale === 'en' ? 'en-US' : 'zh-CN')
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const

/**
 * 字节数 → 带单位。产物清单里的 blob 从几十 MB 的适配器到几十 GB 的租户自己存进来的权重，
 * 裸数字（`{n}MB` 那种插值）在这里会读出「988000000 MB」。按 1024 进位、保留 10 以内
 * 一位小数，是为了让「同一个文件」在列表行与下载弹层里给出同一个字符串。
 */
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

/**
 * Pretty-print a parsed JSON value for non-JSX state/text displays (e.g. Playground terminal).
 * Keeps JSON formatting behind a single shared helper instead of ad-hoc stringify wrappers.
 */
export function formatJsonPretty(value: unknown): string {
  return JSON.stringify(value, null, 2)
}
