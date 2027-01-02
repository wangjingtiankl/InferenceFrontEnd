import { describe, expect, it } from 'vitest'
import {
  announcementActionPath,
  announcementBody,
  announcementPublicActionPath,
  announcementTitle,
  announcementsKeys,
  type PublicAnnouncement,
} from './announcements'

function item(overrides: Partial<PublicAnnouncement> = {}): PublicAnnouncement {
  return {
    id: 'ann_1',
    kind: 'announcement',
    pinned: false,
    titleZh: '中文标题',
    bodyZh: '中文正文',
    titleEn: null,
    bodyEn: null,
    actionUrl: null,
    startsAt: null,
    endsAt: null,
    createdAt: '2026-09-30T00:00:00.000Z',
    ...overrides,
  }
}

describe('announcementActionPath', () => {
  it('accepts console-relative paths only', () => {
    expect(announcementActionPath(item({ actionUrl: '/billing?topup=19.00' }))).toBe('/billing?topup=19.00')
    expect(announcementActionPath(item({ actionUrl: '/models' }))).toBe('/models')
    expect(announcementActionPath(item({ actionUrl: 'https://evil.example/steal' }))).toBeNull()
    expect(announcementActionPath(item({ actionUrl: '//evil.example/steal' }))).toBeNull()
    expect(announcementActionPath(item({ actionUrl: '/\\evil.example' }))).toBeNull()
    expect(announcementActionPath(item({ actionUrl: 'javascript:alert(1)' }))).toBeNull()
    expect(announcementActionPath(item({ actionUrl: 'billing' }))).toBeNull()
    expect(announcementActionPath(item({ actionUrl: '/bill\ning' }))).toBeNull()
    expect(announcementActionPath(item())).toBeNull()
  })
})

describe('announcementPublicActionPath', () => {
  it('accepts only real public paths, zh and /en variants', () => {
    expect(announcementPublicActionPath(item({ actionUrl: '/login' }))).toBe('/login')
    expect(announcementPublicActionPath(item({ actionUrl: '/en/login' }))).toBe('/en/login')
    expect(announcementPublicActionPath(item({ actionUrl: '/en' }))).toBe('/en')
    expect(announcementPublicActionPath(item({ actionUrl: '/calculator?from=ann' }))).toBe('/calculator?from=ann')
    expect(announcementPublicActionPath(item({ actionUrl: '/en/deployments' }))).toBeNull()
    expect(announcementPublicActionPath(item({ actionUrl: '/deployments' }))).toBeNull()
    expect(announcementPublicActionPath(item({ actionUrl: 'https://evil.example/steal' }))).toBeNull()
  })
})

describe('locale fallback', () => {
  it('zh-first: zh readers get zh copy, en readers fall back to zh when no en copy exists', () => {
    const zhOnly = item()
    expect(announcementTitle(zhOnly, 'zh')).toBe('中文标题')
    expect(announcementTitle(zhOnly, 'en')).toBe('中文标题')
    expect(announcementBody(zhOnly, 'en')).toBe('中文正文')
  })

  it('en readers get the en copy when present', () => {
    const bilingual = item({ titleEn: 'English title', bodyEn: 'English body' })
    expect(announcementTitle(bilingual, 'en')).toBe('English title')
    expect(announcementBody(bilingual, 'en')).toBe('English body')
    expect(announcementTitle(bilingual, 'zh-CN')).toBe('中文标题')
    expect(announcementTitle(bilingual, 'en-US')).toBe('English title')
  })
})

describe('announcementsKeys', () => {
  it('plain non-org tuples — no orgId slot (platform-level resource)', () => {
    expect(announcementsKeys.public).toEqual(['announcements', 'public'])
    expect(announcementsKeys.admin).toEqual(['announcements', 'admin'])
  })
})
