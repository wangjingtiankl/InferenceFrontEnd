import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import zh from '@/locales/zh.json'
import en from '@/locales/en.json'
import { resolveInitialLocale, LOCALE_KEY, SUPPORTED_LOCALES, FALLBACK_LOCALE } from './config'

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
