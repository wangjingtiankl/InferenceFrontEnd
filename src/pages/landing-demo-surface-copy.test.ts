import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const
const NAMESPACES = ['landing', 'calculator'] as const

function flatten(node: unknown, prefix = ''): Array<[string, string]> {
  if (typeof node === 'string') return prefix ? [[prefix, node]] : []
  if (Array.isArray(node)) return node.flatMap((item, i) => flatten(item, `${prefix}.${i}`))
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key))
  return []
}

const load = (locale: (typeof LOCALES)[number]) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../locales', `${locale}.json`), 'utf8')) as unknown

const PATTERNS: Record<(typeof LOCALES)[number], RegExp> = {
  zh: /评估|有界\s*demo|免费额度|免费版|试用|体验版|白嫖/i,
  en: /\bfree\s+(?:tier|plan|trial|quota|tokens?|credits?)\b|\bbounded demo\b|\bdemo surface\b|\bplayground credit/i,
}

const publicHits = (locale: (typeof LOCALES)[number]) => {
  const doc = load(locale) as Record<string, unknown>
  const pattern = PATTERNS[locale]
  return NAMESPACES.flatMap((ns) => flatten(doc[ns], ns)).filter(([, text]) => pattern.test(text)).map(([key]) => key)
}

describe('公开面不出现有界 demo 面口径', () => {
  for (const locale of LOCALES) {
    it(`${locale}：landing.* 与 calculator.* 零命中`, () => {
      const hits = publicHits(locale)
      expect(hits, `${locale} 出现了已作废的 demo 面口径：${hits.join('、')}`).toEqual([])
    })
  }
})
