// Shared unwrap contract — consolidates the 6+ per-page extract*/pickArray/unwrapVersion/safeSlice/safeDate implementations.
// Purely additive; existing callers are NOT migrated yet. Covers all envelope shapes observed across
// Models / Deployments / Training / Datasets / Quantization / ApiKeys / Observability / GPU catalog.
// Backend envelope is not yet canonical; this layer peels known wrappers deterministically.

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

// Peels outer envelope layers up to 3 deep, handling { data }, { success, data }, and double-nested { data: { data } }.
// Returns the innermost payload or the original value if no envelope detected.
export function unwrapEnvelope<T>(raw: unknown): T {
  let cur: unknown = raw
  for (let i = 0; i < 3; i++) {
    if (!isRecord(cur)) break
    // { success: boolean, data: T } or { data: T }
    if ('data' in cur) {
      const d = (cur as Record<string, unknown>).data
      // avoid peeling when data is the same reference (defensive)
      if (d !== undefined && d !== cur) {
        cur = d
        continue
      }
    }
    break
  }
  return cur as T
}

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

// Back-compat aliases — deprecated per-page names, now unified
export const safeDate = formatDate
export const safeDateTime = formatDateTime

// ID display convention: short code + full tooltip + copy.
// Spec: "有的全量 36 字符 break-all、有的截 8 位、有的截 12 位" <span aria-hidden="true">→</span> unify to short 8 with middle-ellipsis helper.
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

// Array unwrapping — handles bare array, keyed object, and nested data wrappers up to 3 levels,
// including success wrappers and paginated envelopes.
// Shapes covered:
//   T[] | { [key]: T[] } | { data: T[] } | { data: { [key]: T[] } } | { data: { data: T[] } }
//   | { success: boolean, data: T[] } | { success: boolean, data: { [key]: T[] } }
//   | { [key]: T[], pagination: {...} } (pagination fields ignored, array extracted)
// plus double-nested { data: { data: { [key]: T[] } } } seen in Datasets 4-level drilling.

export function pickArray<T>(raw: unknown, key: string): T[] {
  if (raw == null) return []
  if (Array.isArray(raw)) return raw as T[]
  if (!isRecord(raw)) return []

  // direct key at top level
  if (Array.isArray((raw as Record<string, unknown>)[key])) return (raw as Record<string, unknown>)[key] as T[]

  // peel data layers iteratively and check key at each level
  let cur: unknown = raw
  for (let depth = 0; depth < 3; depth++) {
    if (!isRecord(cur) || !('data' in cur)) break
    const d = (cur as Record<string, unknown>).data
    if (d == null) break
    if (Array.isArray(d)) return d as T[]
    if (isRecord(d)) {
      if (Array.isArray((d as Record<string, unknown>)[key])) return (d as Record<string, unknown>)[key] as T[]
      if (Array.isArray((d as Record<string, unknown>).data)) return (d as Record<string, unknown>).data as T[]
      // check deeper: d.data
      if (isRecord((d as Record<string, unknown>).data)) {
        const inner = (d as Record<string, unknown>).data as Record<string, unknown>
        if (Array.isArray(inner[key])) return inner[key] as T[]
        if (Array.isArray(inner.data)) return inner.data as T[]
      }
    }
    cur = d
  }

  // also handle bare { data: { [key]: T[] } } without array check above (fallback explicit)
  // and generic: if raw has single array-valued key matching `key`, already handled.

  return []
}

// Tries multiple keys in order (e.g. ['models','deployments','datasets','keys','jobs','versions','items'])
export function unwrapArray<T>(raw: unknown, keys: string[]): T[] {
  if (raw == null) return []
  if (Array.isArray(raw)) return raw as T[]
  for (const k of keys) {
    const arr = pickArray<T>(raw, k)
    if (arr.length) return arr
  }
  // fallback: if envelope unwraps to an array directly
  const unwrapped = unwrapEnvelope<unknown>(raw)
  if (Array.isArray(unwrapped)) return unwrapped as T[]
  return []
}

// Paginated wrappers: { data: T[], total, page } or { data: { items: T[], total } } or plain array.
// Returns items + optional total.
export function unwrapPaginated<T>(
  raw: unknown,
  key: string,
): { items: T[]; total?: number } {
  const items = pickArray<T>(raw, key)
  let total: number | undefined
  if (isRecord(raw)) {
    const r = raw as Record<string, unknown>
    if (typeof r.total === 'number') total = r.total
    else if (typeof r.count === 'number') total = r.count
    else if (isRecord(r.data)) {
      const d = r.data as Record<string, unknown>
      if (typeof d.total === 'number') total = d.total
      else if (typeof d.count === 'number') total = d.count
    }
    // also check pagination object
    if (total == null && isRecord(r.pagination) && typeof (r.pagination as Record<string, unknown>).total === 'number') {
      total = (r.pagination as Record<string, unknown>).total as number
    }
  }
  return { items, total }
}

// Single-object unwrapping — handles bare object, { [key]: T }, { data: T }, { data: { [key]: T } }, { data: { data: T } }.
// Also handles success wrappers. Heuristic: if object has 'id' or 'lifecycleState' or key hint, treat as singleton.
// For quantization unwrapVersion shapes: { version }, { data: { version } }, { data: { id,... } }, { id,... }

export function unwrapSingleton<T extends object>(raw: unknown, key?: string): T | null {
  if (raw == null || typeof raw !== 'object') return null
  if (Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>

  // direct keyed
  if (key && r[key] && typeof r[key] === 'object' && !Array.isArray(r[key])) return r[key] as T
  if (key && r[key] && typeof r[key] === 'object') {
    // if key holds array, not singleton
  }

  // data-keyed
  if (r.data && typeof r.data === 'object' && !Array.isArray(r.data)) {
    const d = r.data as Record<string, unknown>
    if (key && d[key] && typeof d[key] === 'object' && !Array.isArray(d[key])) return d[key] as T
    // bare singleton inside data (has id)
    if ('id' in d) return d as unknown as T
    if (d.data && typeof d.data === 'object' && !Array.isArray(d.data) && 'id' in (d.data as Record<string, unknown>)) {
      return d.data as unknown as T
    }
    // data.version pattern
    if (key && d.data && typeof d.data === 'object' && key in (d.data as Record<string, unknown>)) {
      const inner = (d.data as Record<string, unknown>)[key]
      if (inner && typeof inner === 'object') return inner as T
    }
  }

  // bare singleton at top level (has id/lifecycleState)
  if ('id' in r) return r as unknown as T

  return null
}

// Convenience: unwrapVersion mirrors per-page unwrapVersion but via generic singleton helper
export function unwrapVersion<T extends object>(raw: unknown): T | null {
  return unwrapSingleton<T>(raw, 'version')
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

// Alias covering extractKeys-like plaintext key shape: { key: "sk-..." } or { data: { key: "sk-..." } }
export function unwrapPlaintextKey(raw: unknown): string | null {
  if (!isRecord(raw)) return null
  const r = raw as Record<string, unknown>
  if (typeof r.key === 'string' && (r.key as string).startsWith('sk-')) return r.key as string
  if (isRecord(r.data) && typeof (r.data as Record<string, unknown>).key === 'string') {
    const k = (r.data as Record<string, unknown>).key as string
    if (k.startsWith('sk-')) return k
  }
  return null
}
