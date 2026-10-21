// 主权措辞守卫（docs/landing-copy.md §4 的 :82 待裁决项）。后端 ADR-0039 今日只背书两件事实：
// 交付**物件**归租户（适配器/数据集/checkpoint 可取回），以及**私有化部署许可**那条路径上的流量
// 不进我们机房。托管 SaaS 的 prompt 与补全确实经过平台网关 —— 所以「数据不出域」这类句子在落地页
// 上是一个资质级的主张，而我们的资质（专票/算法备案/等保）一件都没有（gh #202 仍 OPEN）。
// 这类措辞漂进新 key 时编译、lint、视觉全都不报错，只有真人读文案时才把它当成承诺。人工记不住，
// 所以钉在这儿：命中的 key 必须 ∈ 已背书 ∪ 已记账；而「已记账」那几项必须**恰好**还在命中，
// 否则白名单会腐烂成谁都能加的通行证。闸只管 PATTERNS 圈定的那两个词族，不管「一切主权含义的
// 表达」—— 换成「留在组织内」这类近义词它就看不见，别把它当文案审校的替身。
//
// ⚠ 「零留存 / no storage, no logs」是另一类主张，这个闸看不见它：它的依据不在主权边界上，
// 而在后端「永不记 prompt/completion 内容」的硬约束（`docs/architecture.md` §12 第 3 条）与
// `observability/access-log.ts` 只记 method/route/status/ids、无请求体（后端 `docs/product.md`
// §5 verified 列）。改那一段时去核这两处，别拿本页的通过当背书。
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const
type Locale = (typeof LOCALES)[number]

const load = (locale: Locale) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../locales', `${locale}.json`), 'utf8')) as unknown

/** 摊平成 `landing.mechanism.uc4Foot` 这样的键路径：主张预算按 key 记，不按整本 JSON 记。 */
function flatten(node: unknown, prefix = ''): Array<[string, string]> {
  if (typeof node === 'string') return prefix ? [[prefix, node]] : []
  if (Array.isArray(node)) return node.flatMap((item, i) => flatten(item, `${prefix}.${i}`))
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key))
  return []
}

// zh 不用裸「不出」了事：原 uc6Desc 写的是「语料不能出门」，中间插了个能字，裸词族会漏掉它。
// 「不能出门」这一支 2026-10-21 起在页面上没有用例了（那句改成「语料不能发到公共 API」），
// 但**分支留着**——词族是闸，闸不随今天的文案收缩：下一个写「语料不能出门」的人照样被拦。
// en 收的是 leave 的否定式 + 「stays inside」；cellDM 那种「Data must leave your domain」是在
// 讲公共 API 对手的缺陷，不是我们的主张，落在否定式之外正好放过。
// 撇号收 ASCII 与 U+2019 两种：落地页正文用印刷撇号（`can’t`），只认 `'?` 会让这个闸
// 在一个词上静默失效 —— 改文案的人不必为通过守卫退回 ASCII 标点。
const PATTERNS: Record<Locale, RegExp> = {
  zh: /不出|不能出门/,
  en: /\b(?:never|can['’]?t|cannot|doesn['’]?t|won['’]?t)\s+leav\w*|\bstays? inside\b/i,
}

/** 2026-10-18：BACKED 清空，`it('背书名单没有空条目')` 一并退场。
 *
 *  名单曾有两条。① `sovereignty.boundary` 里的「托管流量过我们的网 / 私有化不出你的
 *  边界」那条免责改成零留存三段后，两个词族都不再命中，按「措辞改对就从名单删掉」的
 *  约定退出。② `landing.paths.comp1`（私有化部署 · 流量不出你的边界）随第五块 `paths`
 *  整块退场而消失。
 *
 *  为什么整块退场而不是把徽章搬走：ADR-0039 form (b) 的交付承诺里那半句「含维护」，
 *  唯一依据是维护附件 —— 而附件是一份不在任何仓里的合同文档（后端 licence-format.md
 *  自述 "a contract document, not a file in this repo"）。落地页上留一条无法对仓内任何
 *  东西取证的履约声称，比不写更糟。
 *
 *  DEBT 名单 2026-10-21 也清空了（三项逐条裁决，理由见下）。 */
const BACKED: readonly string[] = []

/** :82 的欠账 —— 措辞改好一项就把它从这份名单删掉；下面那条用例保证没人偷偷留着空条目。
 *  key 路径 2026-10-18 随用例目录并入机制块：`landing.proof.*` → `landing.mechanism.*`。
 *
 *  2026-10-21 三项逐条裁决完，名单清空。逐条理由：
 *
 *  ① `mechanism.uc4Desc`「……，语料不出组织。」—— 删掉那半句。这是**我们**的数据边界
 *     声称，且没有点名任何交付形态：ADR-0039 form (a)（客户边界数据面）未建，PRODUCT.md
 *     的 talk-track 禁句写着「never claim prompts/completions/data stay out of our network
 *     unless the sentence names the delivery form that delivers it」。落地页今天也没有
 *     私有化那一档（第五块 `paths` 已退场），读者无处对照这个形态。租户隔离的真话在
 *     hero 徽章「数据按组织隔离」与块 01 的边界三段里，这张卡不必再声称一次。
 *  ② `mechanism.uc4Foot`「拿到手 · 数据不出域的私有端点」—— 换成交付物：「拿到手 · 合同
 *     预筛端点」。同一个未建的形态，同一条禁句；这里只需要说清拿到手的是什么。
 *  ③ `mechanism.uc6Desc`「语料不能出门」—— 不删，改钉对象：「语料不能发到公共 API」。
 *     原来那句两可：既像「你的语料不出我们的网」（假——微调本就要把语料送进来），又像
 *     「你的语料不出公司」（真——但那是读者自己的规矩，不是我们的边界）。把对象钉成公共
 *     API 之后，它只说读者为什么不能继续用公共大模型，不再像一条边界承诺。
 *
 *  名单空了，断言留着：它是**跟着名单走**的（对 DEBT 里的每一条要求「仍然命中」），
 *  今天没有条目可断言，明天有人再往 DEBT 里加一条越权措辞，纪律自动恢复。 */
const DEBT: readonly string[] = []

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

  it('记账的条目都还在命中', () => {
    // 不再命中 = 措辞已经改对，那就该同步删掉 DEBT 条目；留着它，下一句越权措辞就伪装成已记账项
    // DEBT 今天为空（2026-10-21 三项逐条裁决完），所以这条断言现在空转 —— 但它跟着名单走：
    // 名单里再添一条，它就自动恢复，不用谁记得回来补。
    for (const locale of LOCALES) {
      const hits = sovereignHits(locale)
      for (const key of DEBT) expect(hits, `${locale} 的 ${key} 已不含主权措辞，请从 DEBT 删除`).toContain(key)
    }
  })
})
