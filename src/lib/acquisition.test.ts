// Deposit-gated referral policy (ADR-0042) — the parts with real branches:
// attribution bounds, the invite-code capture, the once-per-org latch, and
// the reason → notice mapping (a refusal must never render as an error, and
// an unknown reason must stay silent).
import { describe, it, expect, beforeEach } from 'vitest'
import {
  attributionSlug,
  beginReferralBind,
  captureReferralCode,
  clearReferralCode,
  ensureAcquisitionEntry,
  hasBoundReferral,
  markAcquisitionEntry,
  markReferralBound,
  pendingReferralCode,
  readAcquisitionEntry,
  referralNotice,
  ACQUISITION_CHANNELS,
} from './acquisition'
import { SK } from './storageKeys'

const INVITER = 'f47ac10b-58cc-4372-a567-0e02b2c3d479'
const INVITER_2 = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'

beforeEach(() => {
  window.localStorage.clear()
})

describe('attributionSlug', () => {
  it('keeps a usable slug lowercase and bounded', () => {
    expect(attributionSlug('  UTM/WeChat Campaign ')).toBe('utm-wechat-campaign')
    expect(attributionSlug('a'.repeat(200))?.length).toBe(64)
  })

  it('drops unusable input instead of sending junk (never a 400)', () => {
    expect(attributionSlug(null)).toBeNull()
    expect(attributionSlug('   ')).toBeNull()
    expect(attributionSlug('微信群')).toBeNull()
    expect(attributionSlug('!!!')).toBeNull()
  })
})

describe('signup entry marker', () => {
  it('round-trips the CTA channel and source', () => {
    markAcquisitionEntry('landing', 'docs-togence')
    expect(readAcquisitionEntry()).toEqual({ channel: 'landing', source: 'docs-togence' })
  })

  it('ensureAcquisitionEntry marks an unattributed signup as unknown but never overwrites a real channel', () => {
    ensureAcquisitionEntry()
    expect(readAcquisitionEntry()).toEqual({ channel: 'unknown', source: null })

    markAcquisitionEntry('partner', 'acme')
    ensureAcquisitionEntry()
    expect(readAcquisitionEntry()).toEqual({ channel: 'partner', source: 'acme' })
  })

  it('converges a corrupted or out-of-whitelist channel to unknown rather than sending it', () => {
    window.localStorage.setItem(SK.acquisitionEntry, 'wechat_group')
    expect(readAcquisitionEntry()?.channel).toBe('unknown')
    window.localStorage.setItem(SK.acquisitionSource, '')
    expect(readAcquisitionEntry()?.source).toBeNull()
    expect(ACQUISITION_CHANNELS).toContain('unknown')
    expect(ACQUISITION_CHANNELS).toContain('referral')
  })
})

describe('referral code capture', () => {
  it('stores a uuid-shaped code from ?ref= and reports it pending', () => {
    captureReferralCode(`?ref=${INVITER}`)
    expect(pendingReferralCode()).toBe(INVITER)
  })

  it('drops anything that is not a uuid — junk never reaches the bind call', () => {
    captureReferralCode('?ref=acme')
    captureReferralCode('?ref=')
    captureReferralCode('?other=1')
    expect(pendingReferralCode()).toBeNull()
  })

  it('is first-code-wins: a second invite link does not overwrite a pending one', () => {
    captureReferralCode(`?ref=${INVITER}`)
    captureReferralCode(`?ref=${INVITER_2}`)
    expect(pendingReferralCode()).toBe(INVITER)
  })

  it('accepts an explicit code and clears after the bind resolves', () => {
    captureReferralCode(undefined, INVITER_2.toUpperCase())
    expect(pendingReferralCode()).toBe(INVITER_2)
    clearReferralCode()
    expect(pendingReferralCode()).toBeNull()
  })
})

describe('once-per-org bind latch', () => {
  // The in-flight set is module state that survives across tests in this
  // file — each case uses its own org ids so a previous case's attempt
  // never leaks into the next assertion.
  it('admits one attempt per org per page load, keyed per org', () => {
    expect(beginReferralBind('latch_a')).toBe(true)
    expect(beginReferralBind('latch_a')).toBe(false)
    expect(beginReferralBind('latch_b')).toBe(true)
  })

  it('closes an org for good once the endpoint answered — a refresh stays silent', () => {
    expect(hasBoundReferral('bound_a')).toBe(false)
    markReferralBound('bound_a')
    expect(hasBoundReferral('bound_a')).toBe(true)
    expect(hasBoundReferral('bound_b')).toBe(false)
  })
})

describe('referralNotice', () => {
  it('confirms a landed binding calmly, naming the reward mechanics', () => {
    expect(referralNotice('bound')).toEqual({
      variant: 'success',
      titleKey: 'acquisition.referral.bound',
      descriptionKey: 'acquisition.referral.boundNote',
    })
  })

  it('renders every refusal as a non-error notice explaining the limit', () => {
    expect(referralNotice('self_referral')).toMatchObject({ variant: 'info', titleKey: 'acquisition.referral.selfReferral' })
    expect(referralNotice('unknown_inviter')).toMatchObject({ variant: 'info', titleKey: 'acquisition.referral.unknownInviter' })
    for (const reason of ['self_referral', 'unknown_inviter']) {
      expect(referralNotice(reason)?.variant).not.toBe('error')
    }
  })

  it('stays silent on existing and on a reason it cannot explain', () => {
    expect(referralNotice('existing')).toBeNull()
    expect(referralNotice('budget_exhausted')).toBeNull()
    expect(referralNotice('')).toBeNull()
  })
})
