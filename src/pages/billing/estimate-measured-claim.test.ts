// 账单面不许说「实测」，除非平台真测过（gh #68）。
//
// 事故形态：`POST /billing/training/estimate` 回的 `confidence: 'empirical'`
// 背后是 sizing 表里的**手写吞吐常数**（后端 `training-price.ts:109-110` 取各
// family 的平均，`:168` 只看 `projected > 0`）—— 平台从未测过这些数
// （`docs/research/throughput-basis.md` §1.1：内部实测 0 条）。控制台却写
// 「按实测吞吐估算」。今天改成「按平台吞吐模型估算」；后端真的测出来之前，
// 对客面一个字都不许提「实测」。
//
// 覆盖面：billing.* 整个命名空间 —— 账单面是对客的估算与结算面，AGENTS.md
// §Product surfaces 已经写明「实测」这类词不进对客面。
// 将来若某句真的成立（后端把 sizing 表的吞吐行标成 measured），该做的是把它
// 写进 ALLOWED 并说明理由，不是放宽正则。
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const

/** 摊平成 `billing.estimate.confidenceEmpirical` 这样的键路径。 */
function flatten(node: unknown, prefix = ''): Array<[string, string]> {
  if (typeof node === 'string') return prefix ? [[prefix, node]] : []
  if (Array.isArray(node)) return node.flatMap((item, i) => flatten(item, `${prefix}.${i}`))
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key))
  return []
}

const billingEntries = (locale: (typeof LOCALES)[number]) => {
  const doc = JSON.parse(
    readFileSync(join(import.meta.dirname, '../../locales', `${locale}.json`), 'utf8'),
  ) as Record<string, unknown>
  return flatten(doc['billing'], 'billing')
}

// zh：实测；en：measured。
const PATTERNS: Record<(typeof LOCALES)[number], RegExp> = {
  zh: /实测/,
  en: /\bmeasured\b/i,
}

/** 例外白名单：键路径 → 理由。今天为空。 */
const ALLOWED: Record<(typeof LOCALES)[number], Record<string, string>> = { zh: {}, en: {} }

describe('账单面不出现没测过的「实测」', () => {
  for (const locale of LOCALES) {
    it(`${locale}：billing.* 不出现「实测」口径`, () => {
      const allowed = ALLOWED[locale]
      const hits = billingEntries(locale)
        .filter(([, text]) => PATTERNS[locale].test(text))
        .map(([key]) => key)
        .filter((key) => !(key in allowed))
      expect(hits, `${locale} 的账单面出现了没测过的「实测」口径：${hits.join('、')}`).toEqual([])
    })
  }

  it('守卫不是空的：billing.* 有键，且两个 confidence 分支都还在', () => {
    for (const locale of LOCALES) {
      const keys = billingEntries(locale).map(([key]) => key)
      expect(keys.length, `${locale} 的 billing.* 命名空间是空的，守卫会空转`).toBeGreaterThan(5)
      expect(keys).toContain('billing.estimate.confidenceEmpirical')
      expect(keys).toContain('billing.estimate.confidenceHeuristic')
    }
  })
})
