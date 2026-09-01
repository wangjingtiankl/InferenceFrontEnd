export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ')
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)
}

export async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  const hash = await crypto.subtle.digest('SHA-256', buf)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function getStoredApiKey(orgId: string): string | null {
  try {
    const raw = localStorage.getItem('inference_api_key')
    if (!raw) return null
    const map = JSON.parse(raw) as Record<string, string>
    return map[orgId] ?? null
  } catch {
    return null
  }
}

export function setStoredApiKey(orgId: string, key: string): void {
  try {
    const raw = localStorage.getItem('inference_api_key')
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {}
    map[orgId] = key
    localStorage.setItem('inference_api_key', JSON.stringify(map))
  } catch {
    // ignore quota
  }
}

export function toDateInput(iso: string): string {
  return iso.slice(0, 10)
}

export function defaultRange(): { from: string; to: string } {
  const now = new Date()
  return {
    from: toDateInput(new Date(now.getTime() - 7 * 24 * 3600 * 1000).toISOString()),
    to: toDateInput(now.toISOString()),
  }
}

/** @deprecated use formatDateLocale from @/lib/unwrap — kept for compat, now wraps locale-aware formatter with zh default */
export function formatApiDate(iso: string): string {
  if (isNaN(Date.parse(iso))) return iso
  // compat: previously en-CA medium/short; now delegates to locale-aware (zh default) for consistency
  try {
    return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(iso))
  } catch {
    return new Date(iso).toISOString().slice(0, 16).replace('T', ' ')
  }
}
