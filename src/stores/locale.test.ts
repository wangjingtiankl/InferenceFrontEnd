import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { LOCALE_KEY, SUPPORTED_LOCALES } from '@/i18n/config'
import i18n, { initialLocale } from '@/i18n'
import { useLocale } from './locale'

describe('useLocale store', () => {
  const originalLocalStorage = globalThis.localStorage
  const originalLang = typeof document !== 'undefined' ? document.documentElement.lang : ''

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: { getItem: vi.fn().mockReturnValue(null), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() },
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
    if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = ''
    // reset store to initial
    useLocale.setState({ locale: 'zh' })
  })

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      writable: true,
      configurable: true,
    })
    try {
      Object.defineProperty(window, 'localStorage', {
        value: originalLocalStorage as unknown as Storage,
        writable: true,
        configurable: true,
      })
    } catch {}
    if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = originalLang
    vi.restoreAllMocks()
  })

  it('initializes with supported locale matching initialLocale seed', () => {
    const { locale } = useLocale.getState()
    expect((SUPPORTED_LOCALES as readonly string[]).includes(locale)).toBe(true)
    expect((SUPPORTED_LOCALES as readonly string[]).includes(initialLocale)).toBe(true)
  })

  it('setLocale persists to localStorage, updates document.lang and calls i18n.changeLanguage', () => {
    const spy = vi.spyOn(i18n, 'changeLanguage').mockResolvedValue(undefined as unknown as never)
    const setItem = (globalThis.localStorage as unknown as { setItem: ReturnType<typeof vi.fn> }).setItem

    useLocale.getState().setLocale('en')

    expect(setItem).toHaveBeenCalledWith(LOCALE_KEY, 'en')
    if (typeof document !== 'undefined' && document.documentElement) {
      expect(document.documentElement.lang).toBe('en')
    }
    expect(spy).toHaveBeenCalledWith('en')
    expect(useLocale.getState().locale).toBe('en')
  })

  it('ignores unsupported locale and does not mutate storage/DOM/i18n', () => {
    const prev = useLocale.getState().locale
    const setItem = (globalThis.localStorage as unknown as { setItem: ReturnType<typeof vi.fn> }).setItem
    const spy = vi.spyOn(i18n, 'changeLanguage').mockResolvedValue(undefined as unknown as never)
    const langBefore = typeof document !== 'undefined' && document.documentElement ? document.documentElement.lang : ''
    // @ts-expect-error testing runtime invalid locale
    useLocale.getState().setLocale('fr')
    expect(useLocale.getState().locale).toBe(prev)
    expect(setItem).not.toHaveBeenCalled()
    expect(spy).not.toHaveBeenCalled()
    if (typeof document !== 'undefined' && document.documentElement) {
      expect(document.documentElement.lang).toBe(langBefore)
    }
  })

  it('handles changeLanguage rejection asynchronously and reverts', async () => {
    vi.spyOn(i18n, 'changeLanguage').mockRejectedValue(new Error('fail'))
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const prev = useLocale.getState().locale
    // start from zh, try en which will reject and revert to zh
    useLocale.setState({ locale: 'zh' })
    if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = 'zh'
    useLocale.getState().setLocale('en')
    // optimistic update before rejection
    expect(useLocale.getState().locale).toBe('en')
    // flush microtasks without real timer
    await Promise.resolve()
    await Promise.resolve()
    expect(consoleSpy).toHaveBeenCalled()
    // reverted
    expect(useLocale.getState().locale).toBe(prev)
  })

  it('handles localStorage.setItem failure without throwing and still updates store', () => {
    const setItem = vi.fn(() => {
      throw new Error('QuotaExceeded')
    })
    Object.defineProperty(globalThis, 'localStorage', {
      value: { getItem: vi.fn().mockReturnValue(null), setItem, removeItem: vi.fn(), clear: vi.fn() },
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
    vi.spyOn(i18n, 'changeLanguage').mockResolvedValue(undefined as unknown as never)
    expect(() => useLocale.getState().setLocale('en')).not.toThrow()
    expect(useLocale.getState().locale).toBe('en')
    if (typeof document !== 'undefined' && document.documentElement) {
      expect(document.documentElement.lang).toBe('en')
    }
  })

  it('guards document.documentElement null without throwing', () => {
    vi.spyOn(i18n, 'changeLanguage').mockResolvedValue(undefined as unknown as never)
    const prevDoc = globalThis.document
    // simulate SSR early where documentElement is null
    if (typeof document !== 'undefined') {
      const orig = document.documentElement
      Object.defineProperty(document, 'documentElement', { value: null, configurable: true, writable: true })
      expect(() => useLocale.getState().setLocale('en')).not.toThrow()
      expect(useLocale.getState().locale).toBe('en')
      Object.defineProperty(document, 'documentElement', { value: orig, configurable: true, writable: true })
    }
    // restore sanity
    if (prevDoc) expect(document.documentElement).toBeTruthy()
  })
})
