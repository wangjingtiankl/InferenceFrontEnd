
import { refBoundKey, SK } from './storageKeys'

export const ACQUISITION_CHANNELS = ['landing', 'docs', 'console', 'referral', 'partner', 'ops', 'unknown'] as const
export type AcquisitionChannel = (typeof ACQUISITION_CHANNELS)[number]

export type ReferralBindReason = 'bound' | 'existing' | 'self_referral' | 'unknown_inviter'

const SOURCE_SLUG_MAX = 64

export function attributionSlug(raw: string | null | undefined): string | null {
  const slug = raw
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SOURCE_SLUG_MAX)
  return slug && slug.length > 0 ? slug : null
}

export type AcquisitionEntry = { channel: AcquisitionChannel; source: string | null }

export function readAcquisitionEntry(): AcquisitionEntry | null {
  try {
    const channel = window.localStorage.getItem(SK.acquisitionEntry)
    if (!channel) return null
    const safe = (ACQUISITION_CHANNELS as readonly string[]).includes(channel)
      ? (channel as AcquisitionChannel)
      : 'unknown'
    return { channel: safe, source: attributionSlug(window.localStorage.getItem(SK.acquisitionSource)) }
  } catch {
    return null
  }
}

export function markAcquisitionEntry(channel: AcquisitionChannel, source?: string | null): void {
  try {
    window.localStorage.setItem(SK.acquisitionEntry, channel)
    const slug = attributionSlug(source)
    if (slug) window.localStorage.setItem(SK.acquisitionSource, slug)
    else window.localStorage.removeItem(SK.acquisitionSource)
  } catch {
  }
}

export function ensureAcquisitionEntry(): void {
  try {
    if (!window.localStorage.getItem(SK.acquisitionEntry)) {
      window.localStorage.setItem(SK.acquisitionEntry, 'unknown')
      window.localStorage.removeItem(SK.acquisitionSource)
    }
  } catch {
  }
}

const REF_CODE_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function captureReferralCode(search?: string, explicit?: string | null): void {
  try {
    const raw = explicit ?? (search !== undefined ? new URLSearchParams(search).get('ref') : null)
    if (!raw || !REF_CODE_RE.test(raw.trim())) return
    if (!window.localStorage.getItem(SK.acquisitionRef)) {
      window.localStorage.setItem(SK.acquisitionRef, raw.trim().toLowerCase())
    }
  } catch {
  }
}

export function pendingReferralCode(): string | null {
  try {
    return window.localStorage.getItem(SK.acquisitionRef)
  } catch {
    return null
  }
}

export function clearReferralCode(): void {
  try {
    window.localStorage.removeItem(SK.acquisitionRef)
  } catch {
  }
}

const inFlightBinds = new Set<string>()

export function beginReferralBind(orgId: string): boolean {
  if (inFlightBinds.has(orgId)) return false
  inFlightBinds.add(orgId)
  return true
}

export function markReferralBound(orgId: string): void {
  inFlightBinds.delete(orgId)
  try {
    window.localStorage.setItem(refBoundKey(orgId), '1')
  } catch {
  }
}

export function hasBoundReferral(orgId: string): boolean {
  if (inFlightBinds.has(orgId)) return true
  try {
    return window.localStorage.getItem(refBoundKey(orgId)) !== null
  } catch {
    return false
  }
}

export type AcquisitionNotice = { variant: 'success' | 'info'; titleKey: string; descriptionKey?: string }

export function referralNotice(reason: ReferralBindReason | string): AcquisitionNotice | null {
  switch (reason) {
    case 'bound':
      return { variant: 'success', titleKey: 'acquisition.referral.bound', descriptionKey: 'acquisition.referral.boundNote' }
    case 'self_referral':
      return { variant: 'info', titleKey: 'acquisition.referral.selfReferral' }
    case 'unknown_inviter':
      return { variant: 'info', titleKey: 'acquisition.referral.unknownInviter' }
    default:
      return null
  }
}
