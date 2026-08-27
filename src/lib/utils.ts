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

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return iso
  }
}

export function formatCny(cny: number): string {
  return `¥${cny.toFixed(4)}`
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

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}
