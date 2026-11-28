import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const
type Locale = (typeof LOCALES)[number]

const load = (locale: Locale) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../locales', `${locale}.json`), 'utf8')) as unknown

function flatten(node: unknown, prefix = ''): Array<[string, string]> {
  if (typeof node === 'string') return prefix ? [[prefix, node]] : []
  if (Array.isArray(node)) return node.flatMap((item, i) => flatten(item, `${prefix}.${i}`))
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key))
  return []
}

const PATTERNS: Record<Locale, RegExp> = {
  zh: /不出|不能出门/,
  en: /\b(?:never|can['’]?t|cannot|doesn['’]?t|won['’]?t)\s+leav\w*|\bstays? inside\b/i,
}

const BACKED: readonly string[] = []

const DEBT: readonly string[] = []

const NOT_A_CLAIM = ['landing.pricing.perUse.terms']

const sovereignHits = (locale: Locale) => {
  const pattern = PATTERNS[locale]
  return flatten(load(locale))
    .filter(([, text]) => pattern.test(text))
    .map(([key]) => key)
}

describe('主权措辞的背书边界', () => {
  for (const locale of LOCALES) {
    it(`${locale}：主权主张只落在已背书或已记账的 key 上`, () => {
      const allowed = new Set([...BACKED, ...DEBT, ...NOT_A_CLAIM])
      const rogue = sovereignHits(locale).filter((key) => !allowed.has(key))
      expect(rogue, `${locale} 出现了未背书的主权措辞：${rogue.join('、')}`).toEqual([])
    })
  }

  it('记账的条目都还在命中', () => {
    for (const locale of LOCALES) {
      const hits = sovereignHits(locale)
      for (const key of DEBT) expect(hits, `${locale} 的 ${key} 已不含主权措辞，请从 DEBT 删除`).toContain(key)
    }
  })
})
