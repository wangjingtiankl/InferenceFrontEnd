// 主权措辞守卫（docs/landing-copy.md §4 的 :82 待裁决项）。后端 ADR-0039 今日只背书两件事实：
// 交付**物件**归租户（适配器/数据集/checkpoint 可取回），以及**私有化部署许可**那条路径上的流量
// 不进我们机房。托管 SaaS 的 prompt 与补全确实经过平台网关 —— 所以「数据不出域」这类句子在落地页
// 上是一个资质级的主张，而我们的资质（专票/算法备案/等保）一件都没有（gh #202 仍 OPEN）。
// 这类措辞漂进新 key 时编译、lint、视觉全都不报错，只有真人读文案时才把它当成承诺。人工记不住，
// 所以钉在这儿：命中的 key 必须 ∈ 已背书 ∪ 已记账；而「已记账」那几项必须**恰好**还在命中，
// 否则白名单会腐烂成谁都能加的通行证。闸只管 PATTERNS 圈定的那两个词族，不管「一切主权含义的
// 表达」—— 换成「留在组织内」这类近义词它就看不见，别把它当文案审校的替身。
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const
type Locale = (typeof LOCALES)[number]

const load = (locale: Locale) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../locales', `${locale}.json`), 'utf8')) as unknown

/** 摊平成 `landing.proof.uc4Foot` 这样的键路径：主张预算按 key 记，不按整本 JSON 记。 */
function flatten(node: unknown, prefix = ''): Array<[string, string]> {
  if (typeof node === 'string') return prefix ? [[prefix, node]] : []
  if (Array.isArray(node)) return node.flatMap((item, i) => flatten(item, `${prefix}.${i}`))
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key))
  return []
}

// zh 不用裸「不出」了事：uc6Desc 写的是「语料不能出门」，中间插了个能字，裸词族会漏掉它。
// en 收的是 leave 的否定式 + 「stays inside」；cellDM 那种「Data must leave your domain」是在
// 讲公共 API 对手的缺陷，不是我们的主张，落在否定式之外正好放过。
const PATTERNS: Record<Locale, RegExp> = {
  zh: /不出|不能出门/,
  en: /\b(?:never|can(?:'?t|not)|doesn'?t|won't)\s+leav\w*|\bstays? inside\b/i,
}

/** form (b) 语境可背书：讲许可形态下的流量，或明说托管路径经过我们的网络（faq.a2 就是那条免责）。 */
const BACKED = [
  'landing.delivery.comp1',
  // 2026-10-16 删除：delivery.boundaryNote 与 faq.a2 近乎逐字重复（托管过我们的网 /
  // 私有化不出你的边界 / 完全不过我们的形态尚未提供 三点全重），按 §1 规则 3 只留 FAQ 那一处。
  'landing.compare.cellDS',
  'landing.faq.a2',
]

/** :82 的欠账 —— 措辞改好一项就把它从这份名单删掉；下面第二条用例保证没人偷偷留着空条目。 */
const DEBT = ['landing.proof.uc4Foot', 'landing.proof.uc4Desc', 'landing.proof.uc6Desc']

/** 命中正则但语义与主权无关：按次卡条款里的「不出现单价」是定价句，不是数据边界句。 */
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

  it('记账的三项都还在命中', () => {
    // 不再命中 = 措辞已经改对，那就该同步删掉 DEBT 条目；留着它，下一句越权措辞就伪装成已记账项
    for (const locale of LOCALES) {
      const hits = sovereignHits(locale)
      for (const key of DEBT) expect(hits, `${locale} 的 ${key} 已不含主权措辞，请从 DEBT 删除`).toContain(key)
    }
  })

  it('背书名单没有空条目', () => {
    for (const locale of LOCALES) {
      const hits = sovereignHits(locale)
      for (const key of BACKED) expect(hits, `${locale} 的 ${key} 不再命中，BACKED 里该删掉它`).toContain(key)
    }
  })
})
