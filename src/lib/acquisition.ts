// Acquisition CTA policy — pure leaf (no imports, no React, no fetch): the
// signup-entry marker the landing/register CTA plants, the once-per-org claim
// latch, and the wire `reason` → notice mapping.
//
// ADR-0037 decision 4 owns the wire side: the ¥50 launch grant is issued lazily
// off the org's first authenticated CTA interaction, idempotent per org, and a
// refusal (phone_limit / ip_limit / no_identity) is a recorded 200 decision —
// never a 5xx. So nothing here may surface an error: every answer maps to a
// calm confirmation, a neutral notice, or silence.

/** Channel whitelist — mirrors the wire enum (`POST /acquisition/launch-grant`).
 *  Low cardinality is the point: the value only ever attributes the grant. */
export const LAUNCH_GRANT_CHANNELS = [
  'landing',
  'docs',
  'console',
  'referral',
  'partner',
  'ops',
  'unknown',
] as const

export type LaunchGrantChannel = (typeof LAUNCH_GRANT_CHANNELS)[number]

/** Where the visitor entered signup (channel + utm/referrer slug), pre-auth. */
export type AcquisitionEntry = { channel: LaunchGrantChannel; source: string | null }

/** Wire reasons this UI knows how to answer. */
export type LaunchGrantReason = 'issued' | 'existing' | 'phone_limit' | 'ip_limit' | 'no_identity'

/** How one acquisition answer renders. `null` = stay silent. */
export type GrantNotice = {
  variant: 'success' | 'info'
  titleKey: string
  descriptionKey?: string
}

const ENTRY_KEY = 'acquisition:entry'
const SOURCE_KEY = 'acquisition:entry:source'
const CLAIMED_PREFIX = 'acquisition:grant:'

/** Once-per-page-load latch: React strict-mode double effects, remounts and
 *  concurrent callers all share one attempt per org. */
const attempted = new Set<string>()

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // private mode / quota — the claim still runs, it just re-runs next visit
  }
}

/** Bounded, low-cardinality attribution slug (≤64 chars, `[a-z0-9._-]`).
 *  Unusable input drops to null rather than sending junk — never an error. */
export function attributionSlug(raw: string | null | undefined): string | null {
  if (!raw) return null
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
  return slug ? slug.slice(0, 64) : null
}

/** utm_source, else the external referrer host — the slug recorded beside the
 *  grant (the backend sanitizes again and drops unusable values). */
export function attributionSource(): string | null {
  try {
    const utm = new URLSearchParams(window.location.search).get('utm_source')
    if (utm) return attributionSlug(utm)
    if (document.referrer) return attributionSlug(new URL(document.referrer).hostname)
  } catch {
    // no window / unparsable referrer
  }
  return null
}

/** Plant the signup entry marker (the CTA's own channel). Called pre-auth.
 *  Stored as two plain strings: the channel is a whitelisted token and the
 *  source a bounded slug, so nothing here needs parsing (and a corrupted value
 *  degrades to `unknown` instead of reaching the wire). */
export function markAcquisitionEntry(
  channel: LaunchGrantChannel,
  source: string | null = attributionSource(),
): void {
  writeStored(ENTRY_KEY, channel)
  writeStored(SOURCE_KEY, source ?? '')
}

/** A signup that arrived by a path we cannot attribute is still a signup — mark
 *  it `unknown` (the wire default) so the grant is still claimed. */
export function ensureAcquisitionEntry(): void {
  if (readStored(ENTRY_KEY) == null) markAcquisitionEntry('unknown')
}

export function readAcquisitionEntry(): AcquisitionEntry | null {
  const raw = readStored(ENTRY_KEY)
  if (raw == null) return null
  const channel = (LAUNCH_GRANT_CHANNELS as readonly string[]).includes(raw)
    ? (raw as LaunchGrantChannel)
    : 'unknown'
  return { channel, source: readStored(SOURCE_KEY) || null }
}

/** A definitive answer (any reason) closes the org's claim for this browser —
 *  a retry/refresh then stays silent instead of firing the endpoint again. */
export function hasClaimedLaunchGrant(orgId: string): boolean {
  return readStored(`${CLAIMED_PREFIX}${orgId}`) != null
}

export function markLaunchGrantClaimed(orgId: string): void {
  writeStored(`${CLAIMED_PREFIX}${orgId}`, new Date().toISOString())
}

/** Claim the one in-flight slot for this org in this page load. */
export function beginLaunchGrantClaim(orgId: string): boolean {
  if (attempted.has(orgId)) return false
  attempted.add(orgId)
  return true
}

const NOTICES: Record<LaunchGrantReason, GrantNotice | null> = {
  // The grant landed — calm confirmation, never a celebration of free money.
  issued: {
    variant: 'success',
    titleKey: 'acquisition.grant.issued',
    descriptionKey: 'acquisition.grant.issuedNote',
  },
  // Already claimed: not a refusal (the org holds its grant) — neutral.
  existing: { variant: 'info', titleKey: 'acquisition.grant.existing' },
  phone_limit: {
    variant: 'info',
    titleKey: 'acquisition.grant.phoneLimit',
    descriptionKey: 'acquisition.grant.phoneLimitNote',
  },
  ip_limit: {
    variant: 'info',
    titleKey: 'acquisition.grant.ipLimit',
    descriptionKey: 'acquisition.grant.ipLimitNote',
  },
  // Not eligible is a state, not a fault — never an error dialog.
  no_identity: {
    variant: 'info',
    titleKey: 'acquisition.grant.notEligible',
    descriptionKey: 'acquisition.grant.notEligibleNote',
  },
}

/** Wire reason → notice. An unknown future reason stays silent: inventing copy
 *  for it would be worse than saying nothing. */
export function grantNotice(reason: string): GrantNotice | null {
  return (NOTICES as Record<string, GrantNotice | null>)[reason] ?? null
}
