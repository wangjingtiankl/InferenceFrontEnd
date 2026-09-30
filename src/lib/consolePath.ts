// Console-relative path whitelist — the ONE check every operator- or
// backend-authored "open this in the console" target passes before it may
// become a rendered href. Shared by the notifications inbox
// (data.actionUrl) and the announcements board (actionUrl); the backend
// refuses the same shapes at write time, so a bad row can never turn a
// console surface into a redirect off the product.
//
// Accepted: `/path`, `/path?query`, `/path#frag` — a leading slash followed
// by no whitespace and no backslash.
// Rejected: absolute URLs (`https://…`, `javascript:…`), protocol-relative
// (`//host/…` — an absolute URL in disguise), backslash variants
// (`/\host/…` — browsers collapse `\` to `/`, making it `//host/…` the
// moment the href leaves the router), bare paths, and any whitespace or
// control char.
export function toConsolePath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const path = raw.trim()
  if (!/^\/[^\s\\]*$/.test(path) || path.startsWith('//')) return null
  return path
}
