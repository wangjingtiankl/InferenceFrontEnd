// Launch-grant CTA policy — the parts with real branches: attribution bounds,
// the once-per-org latch, and the reason → notice mapping (a refusal must never
// render as an error, and an unknown reason must stay silent).
import { describe, it, expect, beforeEach } from 'vitest'
import {
  attributionSlug,
  beginLaunchGrantClaim,
  ensureAcquisitionEntry,
  grantNotice,
  hasClaimedLaunchGrant,
  markAcquisitionEntry,
  markLaunchGrantClaimed,
  readAcquisitionEntry,
  LAUNCH_GRANT_CHANNELS,
} from './acquisition'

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
    window.localStorage.setItem('acquisition:entry', 'wechat_group')
    expect(readAcquisitionEntry()?.channel).toBe('unknown')
    window.localStorage.setItem('acquisition:entry:source', '')
    expect(readAcquisitionEntry()?.source).toBeNull()
    expect(LAUNCH_GRANT_CHANNELS).toContain('unknown')
  })
})

describe('once-per-org claim latch', () => {
  it('admits one attempt per org per page load, keyed per org', () => {
    expect(beginLaunchGrantClaim('org_a')).toBe(true)
    expect(beginLaunchGrantClaim('org_a')).toBe(false)
    expect(beginLaunchGrantClaim('org_b')).toBe(true)
  })

  it('closes an org for good once the endpoint answered — a refresh stays silent', () => {
    expect(hasClaimedLaunchGrant('org_a')).toBe(false)
    markLaunchGrantClaimed('org_a')
    expect(hasClaimedLaunchGrant('org_a')).toBe(true)
    expect(hasClaimedLaunchGrant('org_b')).toBe(false)
  })
})

describe('grantNotice', () => {
  it('confirms a landed grant calmly', () => {
    expect(grantNotice('issued')).toEqual({
      variant: 'success',
      titleKey: 'acquisition.grant.issued',
      descriptionKey: 'acquisition.grant.issuedNote',
    })
  })

  it('renders every refusal as a non-error notice explaining the limit', () => {
    expect(grantNotice('existing')).toMatchObject({ variant: 'info', titleKey: 'acquisition.grant.existing' })
    expect(grantNotice('phone_limit')).toMatchObject({ variant: 'info', titleKey: 'acquisition.grant.phoneLimit' })
    expect(grantNotice('ip_limit')).toMatchObject({ variant: 'info', titleKey: 'acquisition.grant.ipLimit' })
    expect(grantNotice('no_identity')).toMatchObject({ variant: 'info', titleKey: 'acquisition.grant.notEligible' })
    for (const reason of ['existing', 'phone_limit', 'ip_limit', 'no_identity']) {
      expect(grantNotice(reason)?.variant).not.toBe('error')
    }
  })

  it('stays silent on a reason it cannot explain', () => {
    expect(grantNotice('budget_exhausted')).toBeNull()
    expect(grantNotice('')).toBeNull()
  })
})
