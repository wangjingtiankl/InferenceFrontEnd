// The operator card-hour ledger's copy lives in its OWN locale book
// (`src/locales/operator.*.json`), registered by the Billing page's module
// scope — so it rides the console's lazy route chunk and never reaches the
// public entry's bundle (see the public-locale guard in `locale.test.ts`).
//
// The risk this pins: if the namespace were never registered, the operator
// billing page would render the raw KEY PATH ("pricing:rateUnit") instead of
// the copy — and no other suite renders that page, so nothing else would
// notice.
import { describe, expect, it } from 'vitest'
import i18n from './index'
import operatorZh from '@/locales/operator.zh.json'
import operatorEn from '@/locales/operator.en.json'
import '@/pages/Billing'

describe('operator locale namespace', () => {
  it('the Billing page registers it — the keys resolve to the copy, not the key path', () => {
    // The active language comes from the environment (navigator / localStorage),
    // so the expectation follows the instance rather than pinning one language.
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
