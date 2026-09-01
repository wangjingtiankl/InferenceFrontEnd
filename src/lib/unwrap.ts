import type { Locale } from '@/i18n/config'

// Pure view helpers — date/id formatting and clipboard. No envelope peeling.
// Transport adapter (src/lib/transport.ts + src/lib/api.ts) is the sole owner of envelope peeling.

// Deterministic date formatting — locale-independent. Uses UTC via toISOString, so the same timestamp
// renders identically on every machine. Returns '—' for missing values, and the raw string for invalid dates.

export function formatDate(value: unknown): string {
  if (value == null || value === '') return '—'
  const d = new Date(String(value))
  if (Number.isNaN(d.getTime())) return String(value)
  // YYYY-MM-DD HH:mm (UTC) — stable, copy-paste friendly, mono-safe
  return d.toISOString().slice(0, 16).replace('T', ' ')
}

export function formatDateTime(value: unknown): string {
  if (value == null || value === '') return '—'
  const d = new Date(String(value))
  if (Number.isNaN(d.getTime())) return String(value)
  // YYYY-MM-DD HH:mm:ss UTC
  return d.toISOString().slice(0, 19).replace('T', ' ') + ' UTC'
}

// ID display convention: short code + full tooltip + copy.
// Spec: "有的全量 36 字符 break-all、有的截 8 位、有的截 12 位" → unify to short 8 with middle-ellipsis helper.
// shortId: first N chars (default 8) — for dense lists, matches previous safeSlice(8) behavior but handles null/undefined.
// shortIdMiddle: head…tail (default 4…4) — preserves uniqueness on ULID overlap, for detail views.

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

// Helper returning props for the ID convention: short + full + title + copy.
// Usage: <span title={p.full}>{p.short}</span> + copy button
export function idDisplayProps(id: unknown, opts?: { len?: number; middle?: boolean }): { short: string; full: string; title: string } {
  const full = String(id ?? '')
  const short = opts?.middle ? shortIdMiddle(full, 4, 4) : shortId(full, opts?.len ?? 8)
  return { short: full ? short : '—', full, title: full }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through
  }
  // non-secure context fallback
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

// Relative time — deterministic "Xm ago" helpers for secondary line (ID + relative time split).
// Uses UTC absolute as title tooltip via formatDate/formatDateTime; label is relative.
export function formatRelativeTime(value: unknown): { label: string; title: string } {
  if (value == null || value === '') return { label: '—', title: '' }
  const d = new Date(String(value))
  const t = d.getTime()
  if (Number.isNaN(t)) return { label: String(value), title: String(value) }
  const title = d.toISOString().slice(0, 16).replace('T', ' ')
  const diffSec = Math.max(0, Math.floor((Date.now() - t) / 1000))
  if (diffSec < 60) return { label: 'just now', title }
  if (diffSec < 3600) return { label: `${Math.floor(diffSec / 60)}m ago`, title }
  if (diffSec < 86400) return { label: `${Math.floor(diffSec / 3600)}h ago`, title }
  if (diffSec < 30 * 86400) return { label: `${Math.floor(diffSec / 86400)}d ago`, title }
  return { label: title, title }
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
      timeZone: 'UTC',
    }).format(d)
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ')
  }
}

export function formatDateTimeLocale(value: unknown, locale: Locale): string {
  const d = parseDateValue(value)
  if (d === null) return value == null || value === '' ? '—' : String(value)
  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(d) + ' UTC'
  } catch {
    return d.toISOString().slice(0, 19).replace('T', ' ') + ' UTC'
  }
}

export function formatRelativeTimeLocale(value: unknown, locale: Locale): { label: string; title: string } {
  if (value == null || value === '') return { label: '—', title: '' }
  const d = parseDateValue(value)
  if (!d) return { label: String(value), title: String(value) }
  const title = formatDateLocale(value, locale)
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000))
  if (diffSec < 60) return { label: locale === 'zh' ? '刚刚' : 'just now', title }
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60)
    return { label: locale === 'zh' ? `${m}分钟前` : `${m}m ago`, title }
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600)
    return { label: locale === 'zh' ? `${h}小时前` : `${h}h ago`, title }
  }
  if (diffSec < 30 * 86400) {
    const days = Math.floor(diffSec / 86400)
    return { label: locale === 'zh' ? `${days}天前` : `${days}d ago`, title }
  }
  return { label: title, title }
}


