// 公开面「有界 demo 面」词汇守卫（docs/landing-copy.md §2/§3 隐含的主张纪律，
// 2026-10-18 随落地页重写立此套）。
//
// 事故形态：已作废的「评估面 / 有界 demo 面 / free tier / trial / free tokens」
// 那套销售口径不会以编译错误的形式回来 —— 它是运营改文案时顺手写进去的一句，
// 全绿的构建照样发版，读者的第一印象变成「这是个玩具」。治理只能靠断言钉住。
//
// 两条纪律：① 公开页零字；② 连否认句（「本页不提供 free tier」）也不许出现 ——
// 否认句把已删的异议请回来，且它本身仍是一个关于 demo 面的断言。
// ⚠ 本套只覆盖 landing.* 与 calculator.* 两个公开命名空间：控制台里「免费额度」
// 之类若有别的措辞由各自的守卫负责；覆盖面扩大前先确认那些文案说的是别的东西。
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const
const NAMESPACES = ['landing', 'calculator'] as const

/** 摊平成 `landing.pricing.perUse.terms` 这样的键路径。 */
function flatten(node: unknown, prefix = ''): Array<[string, string]> {
  if (typeof node === 'string') return prefix ? [[prefix, node]] : []
  if (Array.isArray(node)) return node.flatMap((item, i) => flatten(item, `${prefix}.${i}`))
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key))
  return []
}

const load = (locale: (typeof LOCALES)[number]) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../locales', `${locale}.json`), 'utf8')) as unknown

// zh：评估面 / 有界 demo 面 / 免费额度 / 试用 / 赠送 token。
// 「评估」单列一条是因为它是那套口径的根词（`评估面` 的中心词），而公开面上
// 今天没有任何正当的「评估」用法（评测一律写「评测」）。若将来确有一句必须用，
// 该做的是把它写进 ALLOWED 白名单并说明理由，不是放宽正则。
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
