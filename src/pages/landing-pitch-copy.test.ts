// 推销措辞守卫（docs/landing-copy.md 规则 9：落地页写给买方，不写给运维）。
//
// 事故形态：白话化是逐键手工做的 —— 下一个改文案的人顺手写回「一价包期 / 上下架 / 首次唤醒」，
// 编译、lint、视觉全都不报错，读者的第一印象又回到「这是给运维看的说明书」。治理只能靠断言钉住。
// 2026-10-21 五批白话化（落地页第一批、公开算账页第一批、对照块 03、用例卡脚注与价目口径、
// 英文 window→term 修补）把公开面里的推销措辞清干净了；这份守卫把那批结论钉成机器可查的。
//
// 两条纪律：
// ① 已退役的推销措辞不得回到公开面 —— 落地页与算账页都算，两个公开页是同一批读者。
// ② **机器词汇不得进公开面**：ADR-0052 把带宽 / 卡型 / 卡时费率 / 时长乘数 / 窗口秒数撤出
//    公开面；2026-10-24 自建侧的机器形态整体退役（读者只填「自己那套每月成本」一个数），
//    于是**读者自己那侧**的机器词也不再有理由留着 —— 显存 / 卡型 / 卡数 / 每卡 / GPU /
//    卡时 / 租卡 / 选卡 一律不许出现。
//
// ⚠ 两页现在用**同一张**禁词表（2026-10-24 之前是两张，读者侧那半张是例外）。
// 键名也在射程内：locale 整本静态 import 进 bundle，键名同样发出去
// （`calculator.stack.cloud-gpu` 就是这么把 GPU 泄进产物的）。
//
// ⚠ 白名单是**键级**的，不是正则的放宽：键级例外讲的是画面本身（画里那台机器叫什么），
// 其余任何键出现「端点 / endpoint」都算回退。hero 右栏那张图换成闭环动画后，
// 画面里不再有端点，这条白名单已随之删除 —— 空白名单是纪律，不是遗漏。
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const
type Locale = (typeof LOCALES)[number]

const load = (locale: Locale) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../locales', `${locale}.json`), 'utf8')) as Record<string, unknown>

/** 摊平成 `landing.mechanism.uc4Foot` 这样的键路径：主张预算按 key 记，不按整本 JSON 记。 */
function flatten(node: unknown, prefix = ''): Array<[string, string]> {
  if (typeof node === 'string') return prefix ? [[prefix, node]] : []
  if (Array.isArray(node)) return node.flatMap((item, i) => flatten(item, `${prefix}.${i}`))
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key))
  return []
}

/** 公开面（落地页 + 算账页）共用的禁词表 —— 推销措辞 + 机器词汇，零容忍。
 *
 *  英文的 `card` 要留一个例外：**`rate card`（费率卡）**是发布价那张表的名字，不是机器词
 *  （它印的是不透明价类 c1…cN，不印卡型）。所以用否定后顾把 `rate card` 放行，其余的
 *  `card` / `cards` 一律禁 —— 禁词表宁可精确到短语，也不要拿一个宽泛的词把规范说法误伤。 */
const BAN: Record<Locale, RegExp> = {
  zh: /端点|一价包期|上下架|首次唤醒|预付余额|包时全含|控制面|数据面|带宽|卡型|卡时|档位|一档|时长档|乘数|供应商|窗口|显存|卡数|每卡|租卡|选卡|GPU/,
  en: /endpoint|staging|prepaid balance|card-hours|control plane|data plane|bandwidth|\btier\b|multiplier|supplier|\bwindow\b|(?<!rate )\bcards?\b|\bGPU\b|\bVRAM\b/i,
}

/** 键名里的机器词 —— locale 整本进 bundle，键名同样发出去。 */
const KEY_BAN = /gpu|vram|card/i

/** 键级白名单：画面本身的名字，不是文案里的推销措辞。
 *  目前为空 —— hero 右栏那张等距线稿换成了闭环动画，画面里不再有端点。 */
const ALLOWED: Record<string, string> = {}

const scan = (locale: Locale, ns: 'landing' | 'calculator'): string[] => {
  const doc = load(locale)
  const pattern = BAN[locale]
  return flatten(doc[ns], ns)
    .filter(([key]) => !(key in ALLOWED))
    .filter(([, text]) => pattern.test(text))
    .map(([key, text]) => `${key} :: ${text}`)
}

/** 键级扫描：只看叶子键名（路径本身是命名空间，不是文案）。 */
const scanKeys = (locale: Locale, ns: 'landing' | 'calculator'): string[] => {
  const doc = load(locale)
  return flatten(doc[ns], ns)
    .map(([path]) => path.split('.').pop() ?? '')
    .filter((leaf) => KEY_BAN.test(leaf))
    .map((leaf) => `${ns}.* :: ${leaf}`)
}

describe('公开面不出现推销措辞与机器词', () => {
  for (const locale of LOCALES) {
    it(`${locale}：landing.* 零命中`, () => {
      const hits = scan(locale, 'landing')
      expect(hits, `${locale} 落地页出现了已退役的推销措辞或机器词：${hits.join(' / ')}`).toEqual([])
    })

    it(`${locale}：calculator.* 零命中`, () => {
      const hits = scan(locale, 'calculator')
      expect(hits, `${locale} 算账页出现了已退役的推销措辞或机器词：${hits.join(' / ')}`).toEqual([])
    })

    it(`${locale}：两个公开命名空间的键名里也没有机器词`, () => {
      const hits = [...scanKeys(locale, 'landing'), ...scanKeys(locale, 'calculator')]
      expect(hits, `${locale} 公开面的键名里出现了机器词：${hits.join(' / ')}`).toEqual([])
    })
  }

  it('扫描真的读到了两个公开命名空间（防改名后空转）', () => {
    const landing = flatten(load('zh').landing, 'landing').map(([key]) => key)
    const calculator = flatten(load('zh').calculator, 'calculator').map(([key]) => key)
    expect(landing).toContain('landing.mechanism.uc1Foot')
    expect(landing).toContain('landing.pricing.tableNote')
    expect(calculator).toContain('calculator.priceLabel')
    expect(calculator).toContain('calculator.machineCostLabel')
  })
})
