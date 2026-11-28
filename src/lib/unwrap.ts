import type { Locale } from '@/i18n/config'



export function shortId(value: unknown, len = 8): string {
  const s = String(value ?? '')
  if (!s) return '—'
  if (s.length <= len) return s
  return s.slice(0, len)
}

export function shortIdMiddle(value: unknown, head = 4, tail = 4): string {
  const s = String(value ?? '')
  if (!s) return '—'
  if (s.length <= head + tail + 1) return s
  return `${s.slice(0, head)}…${s.slice(-tail)}`
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

function parseDateValue(value: unknown): Date | null {
  if (value == null || value === '') return null
  const d = new Date(String(value))
  return Number.isNaN(d.getTime()) ? null : d
}

function localeTag(locale: Locale): string {
  return locale === 'zh' ? 'zh-CN' : 'en-US'
}

export function formatDateLocale(value: unknown, locale: Locale): string {
  const d = parseDateValue(value)
  if (d === null) return value == null || value === '' ? '—' : String(value)
  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(d)
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ')
  }
}

const RELATIVE_FORMATTERS: Record<Locale, Intl.RelativeTimeFormat> = {
  zh: new Intl.RelativeTimeFormat(localeTag('zh'), { numeric: 'always', style: 'narrow' }),
  en: new Intl.RelativeTimeFormat(localeTag('en'), { numeric: 'always', style: 'narrow' }),
}

export function formatRelativeTimeLocale(value: unknown, locale: Locale): { label: string; title: string } {
  if (value == null || value === '') return { label: '—', title: '' }
  const d = parseDateValue(value)
  if (!d) return { label: String(value), title: String(value) }
  const title = formatDateLocale(value, locale)
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000))
  if (diffSec < 60) return { label: locale === 'zh' ? '刚刚' : 'just now', title }
  const rtf = RELATIVE_FORMATTERS[locale]
  if (diffSec < 3600) return { label: rtf.format(-Math.floor(diffSec / 60), 'minute'), title }
  if (diffSec < 86400) return { label: rtf.format(-Math.floor(diffSec / 3600), 'hour'), title }
  if (diffSec < 30 * 86400) return { label: rtf.format(-Math.floor(diffSec / 86400), 'day'), title }
  return { label: title, title }
}


