import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import zh from '@/locales/zh.json'
import en from '@/locales/en.json'
import operatorZh from '@/locales/operator.zh.json'
import operatorEn from '@/locales/operator.en.json'
import consoleUxZh from '@/locales/consoleUx.zh.json'
import consoleUxEn from '@/locales/consoleUx.en.json'
import { GPU_BANDS } from '@/lib/gpuBands'
import { resolveInitialLocale, LOCALE_KEY, FALLBACK_LOCALE } from './config'

function flatten(obj: Record<string, unknown>, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flatten(v as Record<string, unknown>, key, out)
    } else {
      out[key] = v
    }
  }
  return out
}

describe('i18n locales', () => {
  it('zh and en have identical key sets', () => {
    const zhKeys = Object.keys(flatten(zh)).sort()
    const enKeys = Object.keys(flatten(en)).sort()
    expect(enKeys).toEqual(zhKeys)
  })

  it('no empty translation values', () => {
    const flatZh = flatten(zh)
    for (const [k, v] of Object.entries(flatZh)) {
      if (typeof v === 'string') {
        expect(v.trim().length, `zh: ${k} empty`).toBeGreaterThan(0)
      }
    }
    const flatEn = flatten(en)
    for (const [k, v] of Object.entries(flatEn)) {
      if (typeof v === 'string') {
        expect(v.trim().length, `en: ${k} empty`).toBeGreaterThan(0)
      }
    }
  })

  it('the two HTML entries mirror landing.meta.description verbatim', () => {
    const entries: Array<[string, { landing: { meta: { description: string } } }]> = [
      ['../../index.html', zh],
      ['../../en/index.html', en],
    ]
    for (const [file, dict] of entries) {
      const html = readFileSync(join(import.meta.dirname, file), 'utf8')
      const description = dict.landing.meta.description
      const desc = html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1]
      const og = html.match(/<meta\s+property="og:description"\s+content="([^"]*)"/)?.[1]
      expect(desc, `${file}: meta description 与 landing.meta.description 已漂移`).toBe(description)
      expect(og, `${file}: og:description 与 landing.meta.description 已漂移`).toBe(description)
    }
  })

  it('the HTML entries mirror landing.meta.title while OG cards keep the hero title', () => {
    const squeeze = (s: string) => s.replace(/&amp;/g, '&').replace(/\s+/g, '')
    const entries: Array<
      [string, string, { landing: { meta: { title: string }; hero: { title1: string; title2: string } } }]
    > = [
      ['../../index.html', '../../public/brand/og-card.html', zh],
      ['../../en/index.html', '../../public/brand/og-card-en.html', en],
    ]
    for (const [file, cardFile, dict] of entries) {
      const html = readFileSync(join(import.meta.dirname, file), 'utf8')
      const metaTitle = squeeze(dict.landing.meta.title)
      const hero = squeeze(`${dict.landing.hero.title1}${dict.landing.hero.title2}`)
      const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''
      const ogTitle = html.match(/<meta\s+property="og:title"\s+content="([^"]*)"/)?.[1] ?? ''
      const ogAlt = html.match(/<meta\s+property="og:image:alt"\s+content="([^"]*)"/)?.[1] ?? ''
      expect(squeeze(ogTitle), `${file}: og:title 与 landing.meta.title 已漂移`).toBe(metaTitle)
      expect(squeeze(title), `${file}: 标签页标题与 landing.meta.title 已漂移`).toBe(`Togence—${metaTitle}`)
      expect(squeeze(ogAlt).startsWith(`Togence—${metaTitle}`), `${file}: og:image:alt 与 landing.meta.title 已漂移`).toBe(true)
      expect(ogAlt, `${file}: og:image:alt 丢了终端条`).toContain('curl https://togence.com/api/v1/chat/completions')
      const card = readFileSync(join(import.meta.dirname, cardFile), 'utf8')
      const h1 = card.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? ''
      expect(squeeze(h1.replace(/<[^>]+>/g, '')), `${cardFile}: OG 卡标题与 hero 标题已漂移`).toBe(hero)
    }
  })

  it('the HTML entries declare canonical URLs and FAQ schema matching visible copy', () => {
    const entries: Array<[string, string, typeof zh]> = [
      ['../../index.html', 'https://togence.com/', zh],
      ['../../en/index.html', 'https://togence.com/en/', en],
    ]
    for (const [file, canonical, dict] of entries) {
      const html = readFileSync(join(import.meta.dirname, file), 'utf8')
      expect(html).toContain(`<link rel="canonical" href="${canonical}" />`)
      const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]
      expect(jsonLd, `${file}: missing JSON-LD`).toBeTruthy()
      const graph = JSON.parse(jsonLd ?? '{}') as { '@graph': Array<{ '@type': string; mainEntity?: Array<{ name: string; acceptedAnswer: { text: string } }> }> }
      const faq = graph['@graph'].find((node) => node['@type'] === 'FAQPage')
      expect(faq?.mainEntity?.map((question) => ({
        q: question.name,
        a: question.acceptedAnswer.text,
      }))).toEqual(dict.landing.faq.items)
    }
  })
})

describe('operator locale — the console-only book (ADR-0556 ledger copy)', () => {

  it('zh and en operator books have identical key sets', () => {
    expect(Object.keys(flatten(operatorEn)).sort()).toEqual(Object.keys(flatten(operatorZh)).sort())
  })

  it('no empty translation values in the operator books', () => {
    for (const [lang, book] of [['zh', operatorZh], ['en', operatorEn]] as const) {
      for (const [k, v] of Object.entries(flatten(book as Record<string, unknown>))) {
        if (typeof v === 'string') expect(v.trim().length, `${lang}: ${k} empty`).toBeGreaterThan(0)
      }
    }
  })

  it('the operator book covers exactly the published band rungs (one owner)', () => {
    expect(Object.keys(operatorZh.desc).sort()).toEqual(Object.keys(GPU_BANDS).sort())
    expect(Object.keys(operatorEn.desc).sort()).toEqual(Object.keys(GPU_BANDS).sort())
  })
})

describe('consoleUx locale overlay', () => {
  it('zh and en consoleUx overlays have identical key sets', () => {
    expect(Object.keys(flatten(consoleUxEn)).sort()).toEqual(Object.keys(flatten(consoleUxZh)).sort())
  })

  it('no empty translation values in consoleUx overlays', () => {
    for (const [lang, book] of [['zh', consoleUxZh], ['en', consoleUxEn]] as const) {
      for (const [k, v] of Object.entries(flatten(book as Record<string, unknown>))) {
        if (typeof v === 'string') expect(v.trim().length, `${lang}: ${k} empty`).toBeGreaterThan(0)
      }
    }
  })
})

describe('public locale — no capability table ships to the reader', () => {
  const CAPABILITY: Record<'zh' | 'en', RegExp> = {
    zh: /显存|卡片小时|卡时|卡型|卡数|每卡|租卡|选卡/,
    en: /VRAM|card[ -]hour/i,
  }

  const strings = (book: Record<string, unknown>): string[] => {
    const flat = flatten(book)
    const out: string[] = []
    for (const [key, value] of Object.entries(flat)) {
      out.push(key)
      if (typeof value === 'string') out.push(value)
      else if (Array.isArray(value)) for (const item of value) if (typeof item === 'string') out.push(item)
    }
    return out
  }

  for (const locale of ['zh', 'en'] as const) {
    it(`${locale}: the public book carries no band ladder and no card-hour unit`, () => {
      const book = (locale === 'zh' ? zh : en) as Record<string, unknown>
      const hits = strings(book).filter((s) => CAPABILITY[locale].test(s))
      expect(hits, `${locale}: 公开本里出现了机器形态或能力表：${[...new Set(hits)].join(' / ')}`).toEqual([])
    })
  }

  it('the operator book IS where the capability table lives (the guard is not vacuous)', () => {
    expect(strings(operatorZh as Record<string, unknown>).some((s) => CAPABILITY.zh.test(s))).toBe(true)
    expect(strings(operatorEn as Record<string, unknown>).some((s) => CAPABILITY.en.test(s))).toBe(true)
  })
})

describe('resolveInitialLocale', () => {
  const originalNavigator = globalThis.navigator
  const originalLocalStorage = globalThis.localStorage

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: vi.fn().mockReturnValue(null),
        setItem: vi.fn(),
      },
      writable: true,
      configurable: true,
    })
    try {
      Object.defineProperty(window, 'localStorage', {
        value: (globalThis as unknown as { localStorage: unknown }).localStorage,
        writable: true,
        configurable: true,
      })
    } catch {}
  })

  afterEach(() => {
    vi.restoreAllMocks()
    Object.defineProperty(globalThis, 'navigator', { value: originalNavigator, writable: true, configurable: true })
    Object.defineProperty(globalThis, 'localStorage', { value: originalLocalStorage, writable: true, configurable: true })
    try {
      Object.defineProperty(window, 'localStorage', {
        value: originalLocalStorage as unknown as Storage,
        writable: true,
        configurable: true,
      })
    } catch {}
    try {
      Object.defineProperty(window, 'navigator', {
        value: originalNavigator as unknown as Navigator,
        writable: true,
        configurable: true,
      })
    } catch {}
  })

  it('returns saved SUPPORTED_LOCALES value from localStorage', () => {
    const store = new Map<string, string>([[LOCALE_KEY, 'en']])
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: (k: string) => store.get(k) ?? null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe('en')
    store.set(LOCALE_KEY, 'zh')
    expect(resolveInitialLocale()).toBe('zh')
  })

  it('ignores an unsupported saved locale and defaults to zh', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => 'fr', setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe('zh')
  })

  it('defaults to zh without consulting an English navigator', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', {
      value: { language: 'en-US', languages: ['en-US', 'zh-CN'] },
      writable: true,
      configurable: true,
    })
    expect(resolveInitialLocale()).toBe(FALLBACK_LOCALE)
  })

  it('handles storage errors gracefully and defaults to zh', () => {
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: () => {
          throw new Error('storage blocked')
        },
        setItem: vi.fn(),
      },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe(FALLBACK_LOCALE)
  })

  it('defaults to zh when navigator is unavailable', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: undefined as unknown as Navigator, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe(FALLBACK_LOCALE)
  })

})
