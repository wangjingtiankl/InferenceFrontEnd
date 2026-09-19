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

// Gateway keys are bearer credentials independent of the session cookie —
// keep them sessionStorage-scoped (die with the tab), one flat key per org,
// and only ever written by explicit Save / key creation, never implicitly on run.
const API_KEY_PREFIX = 'inference_api_key:'

export function getStoredApiKey(orgId: string): string | null {
  try {
    return sessionStorage.getItem(API_KEY_PREFIX + orgId)
  } catch {
    return null
  }
}

export function setStoredApiKey(orgId: string, key: string): void {
  try {
    sessionStorage.setItem(API_KEY_PREFIX + orgId, key)
  } catch {
    // ignore quota
  }
}

export function removeStoredApiKey(orgId: string): void {
  try {
    sessionStorage.removeItem(API_KEY_PREFIX + orgId)
  } catch {
    // ignore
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
