import { describe, expect, it } from 'vitest'
import i18n from './index'
import operatorZh from '@/locales/operator.zh.json'
import operatorEn from '@/locales/operator.en.json'
import '@/pages/Billing'

describe('operator locale namespace', () => {
  it('the Billing page registers it — the keys resolve to the copy, not the key path', () => {
    const book = i18n.language === 'en' ? operatorEn : operatorZh
    expect(i18n.t('pricing:rateUnit')).toBe(book.rateUnit)
    expect(i18n.t('pricing:billingRule')).toBe(book.billingRule)
    expect(i18n.t('pricing:packageRule')).toBe(book.packageRule)
    expect(i18n.t('pricing:desc.24G')).toBe(book.desc['24G'])
  })

  it('both languages are registered', async () => {
    await i18n.changeLanguage('en')
    expect(i18n.t('pricing:rateUnit')).toBe(operatorEn.rateUnit)
    await i18n.changeLanguage('zh')
    expect(i18n.t('pricing:rateUnit')).toBe(operatorZh.rateUnit)
  })
})
