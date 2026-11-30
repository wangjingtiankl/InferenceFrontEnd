import { describe, expect, it } from 'vitest'
import i18n, { i18nReady, initialLocale } from '@/i18n'

describe('i18n 语言书按需加载', () => {
  it('启动只加载当前语言，另一本在切换时才加载', async () => {
    await i18nReady
    const other = initialLocale === 'zh' ? 'en' : 'zh'
    expect(i18n.hasResourceBundle(initialLocale, 'translation')).toBe(true)
    expect(i18n.hasResourceBundle(other, 'translation')).toBe(false)
    expect(i18n.t('landing.hero.title1')).not.toBe('landing.hero.title1')
    expect(i18n.hasResourceBundle(other, 'translation')).toBe(false)
    await i18n.changeLanguage(other)
    expect(i18n.hasResourceBundle(other, 'translation')).toBe(true)
  })
})
