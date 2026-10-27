import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import zh from '@/locales/zh.json'
import en from '@/locales/en.json'
import operatorZh from '@/locales/operator.zh.json'
import operatorEn from '@/locales/operator.en.json'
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

  it('the two HTML entries mirror landing.hero.subtitle verbatim', () => {
    // docs/landing-copy.md §4：head 是副标题的第二份拷贝。搜索摘要与分享卡读的是它，改副标题
    // 时漏了这两份，外面看到的还是旧口径 —— 页面本身看不出问题，只有真去读搜索结果才发现。
    // 按 §4 的「逐字等于」钉住，不做前缀相似之类的软匹配。
    const entries: Array<[string, { landing: { hero: { subtitle: string } } }]> = [
      ['../../index.html', zh],
      ['../../en/index.html', en],
    ]
    for (const [file, dict] of entries) {
      const html = readFileSync(join(import.meta.dirname, file), 'utf8')
      const subtitle = dict.landing.hero.subtitle
      const desc = html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1]
      const og = html.match(/<meta\s+property="og:description"\s+content="([^"]*)"/)?.[1]
      expect(desc, `${file}: meta description 与 landing.hero.subtitle 已漂移`).toBe(subtitle)
      expect(og, `${file}: og:description 与 landing.hero.subtitle 已漂移`).toBe(subtitle)
    }
  })

  it('the two HTML entries mirror the hero title (tab title, og:title, og:image:alt, OG card)', () => {
    // gh #73：hero 标题改写成「模型你选，…」后，head 的三份拷贝（标签页标题、og:image:alt，
    // 以及 og:image 源文件 OG 卡的 h1）漏改 —— 页签与分享卡仍在说旧口径（「模型你带来」），
    // 与同页 hero 相反。head 是 hero 标题的第二份拷贝，与副标题同一条纪律：逐字钉住。
    // 空格不计（en 的 og:title 在逗号后带一个空格，zh 不带；hero h1 本身也是两行）。
    const squeeze = (s: string) => s.replace(/\s+/g, '')
    const entries: Array<
      [string, string, { landing: { hero: { title1: string; title2: string } } }]
    > = [
      ['../../index.html', '../../public/brand/og-card.html', zh],
      ['../../en/index.html', '../../public/brand/og-card-en.html', en],
    ]
    for (const [file, cardFile, dict] of entries) {
      const html = readFileSync(join(import.meta.dirname, file), 'utf8')
      const hero = squeeze(`${dict.landing.hero.title1}${dict.landing.hero.title2}`)
      const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''
      const ogTitle = html.match(/<meta\s+property="og:title"\s+content="([^"]*)"/)?.[1] ?? ''
      const ogAlt = html.match(/<meta\s+property="og:image:alt"\s+content="([^"]*)"/)?.[1] ?? ''
      expect(squeeze(ogTitle), `${file}: og:title 与 hero 标题已漂移`).toBe(hero)
      expect(squeeze(title), `${file}: 标签页标题与 hero 标题已漂移`).toBe(`Togence—${hero}`)
      expect(squeeze(ogAlt).startsWith(`Togence—${hero}`), `${file}: og:image:alt 与 hero 标题已漂移`).toBe(true)
      expect(ogAlt, `${file}: og:image:alt 丢了终端条`).toContain('curl https://togence.com/api/v1/chat/completions')
      // OG 卡源文件（→ public/og-card{,-en}.png）是分享图本体，alt 描述的就是它
      const card = readFileSync(join(import.meta.dirname, cardFile), 'utf8')
      const h1 = card.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? ''
      expect(squeeze(h1.replace(/<[^>]+>/g, '')), `${cardFile}: OG 卡标题与 hero 标题已漂移`).toBe(hero)
    }
  })
})

describe('operator locale — the console-only book (ADR-0041 ledger copy)', () => {
  // The operator card-hour ledger's copy (the five band rungs + the card-hour
  // unit) is OUR capability table. The public entry chunk ships the whole
  // public book to every anonymous visitor, so a key that stays in that book
  // is a key the reader can read — the ledger's copy therefore lives in its
  // own file, imported only by the console's Billing route chunk.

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
    // The copy and the ledger are two views of one list: a rung with no copy
    // would render a raw key on the operator's billing page.
    expect(Object.keys(operatorZh.desc).sort()).toEqual(Object.keys(GPU_BANDS).sort())
    expect(Object.keys(operatorEn.desc).sort()).toEqual(Object.keys(GPU_BANDS).sort())
  })
})

describe('public locale — no capability table ships to the reader', () => {
  // The public books are the whole bundle of the public entry (`index.html` +
  // `en/index.html` share one chunk). Machine form AND our band ladder must
  // not be in them: 2026-10-24 ruled that publishing the VRAM buckets
  // published our capability table.
  const CAPABILITY: Record<'zh' | 'en', RegExp> = {
    zh: /显存|卡片小时|卡时|卡型|卡数|每卡|租卡|选卡/,
    en: /VRAM|card[ -]hour/i,
  }

  /** Every string the book carries — the values AND the key names (the
   *  ladder's rungs are key names: `desc.24G`). */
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
    // reset localStorage mock to empty; define on globalThis for consistency with resolveInitialLocale's window.localStorage check
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: vi.fn().mockReturnValue(null),
        setItem: vi.fn(),
      },
      writable: true,
      configurable: true,
    })
    // also mirror to window for jsdom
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

  it('ignores unsupported saved locale and falls back to navigator', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => 'fr', setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'zh-CN' }, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe('zh')
  })

  it('returns FALLBACK_LOCALE when no saved and navigator not zh', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'fr-FR' }, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe(FALLBACK_LOCALE)
  })

  it('handles storage errors gracefully', () => {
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
    // should not throw; en from navigator must be returned, not fallback zh
    const locale = resolveInitialLocale()
    expect(locale).toBe('en')
  })

  it('uses navigator zh prefix to return zh when supported', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'zh-TW' }, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe('zh')
  })

  it('returns en for navigator en-US when no saved locale', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe('en')
  })

  it('returns en for navigator en-GB when no saved locale', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-GB' }, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe('en')
  })

  it('respects navigator.languages ranked list over single language', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', {
      value: { language: 'fr-FR', languages: ['fr-FR', 'en-US'] },
      writable: true,
      configurable: true,
    })
    expect(resolveInitialLocale()).toBe('en')
  })

  it('prefers zh when zh appears in navigator.languages', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', {
      value: { language: 'fr-FR', languages: ['zh-TW', 'en-US'] },
      writable: true,
      configurable: true,
    })
    expect(resolveInitialLocale()).toBe('zh')
  })

  it('returns FALLBACK when navigator is undefined', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: undefined as unknown as Navigator, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe(FALLBACK_LOCALE)
  })

  it('returns FALLBACK when navigator.language is undefined', () => {
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: () => null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: {}, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe(FALLBACK_LOCALE)
  })

  it('saved locale takes precedence over navigator', () => {
    const store = new Map<string, string>([[LOCALE_KEY, 'zh']])
    Object.defineProperty(window, 'localStorage', {
      value: { getItem: (k: string) => store.get(k) ?? null, setItem: vi.fn() },
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, writable: true, configurable: true })
    expect(resolveInitialLocale()).toBe('zh')
  })

})
