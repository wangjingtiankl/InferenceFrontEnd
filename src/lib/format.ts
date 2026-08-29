/**
 * Unified formatters — single source for dates/prices/counts
 * Use these instead of ad-hoc Intl / toLocaleString / template literals.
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

export function formatPrice(cny: number, opts?: { per?: string }): string {
  if (!Number.isFinite(cny)) return '—'
  const base = `¥${cny.toFixed(2)}`
  return opts?.per ? `${base}/${opts.per}` : base
}

export function formatCount(n: number): string {
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString('en-US')
}

export function formatTokens(n: number): string {
  if (!Number.isFinite(n)) return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}
