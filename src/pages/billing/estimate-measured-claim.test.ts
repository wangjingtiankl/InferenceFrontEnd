// 对客文案不许说「实测」，除非平台真测过（gh #68，gh #247 复发）。
//
// 事故形态：`POST /billing/training/estimate` 回的 `confidence: 'empirical'`
// 背后是 sizing 表里的**手写吞吐常数**（后端 `training-price.ts` 只看
// `projected > 0`）—— 平台从未测过这些数（`docs/research/throughput-basis.md`
// §1.1：内部实测 0 条）。控制台却写「按实测吞吐估算」。
//
// 后端 Stage 4（ADR-0076）之后的分工：每个对客数字在构造处带上出处
// （`priceProvenance: measured|derived|heuristic|quote`），控制台渲染出处，
// 不手写口径 —— 所以这里把 ban 从 `billing.*` 扩到**两个对客 locale 的全部键**
// （zh.json / en.json；operator.* 是内部面，不管）。
//
// `估算` 刻意不 ban：gh #247 收口后 `heuristic` 的诚实用词就是「估算」
// （confidenceHeuristic = 「按经验估算」），ban 它会逼文案撒谎。
// 「实测」也允许**否定句** —— 「还没有实测数据」正是 ADR-0074 要求页面对
// 「按需报价」行说的话；这类句子进 ALLOWED，一句一个理由。
//
// 将来若某句真的成立（后端把 sizing 表的吞吐行标成 `throughputMeasured: true`），
// 该做的是把它写进 ALLOWED 并说明理由，不是放宽正则。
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

const entries = (locale: (typeof LOCALES)[number]) => {
  const doc = JSON.parse(
    readFileSync(join(import.meta.dirname, '../../locales', `${locale}.json`), 'utf8'),
  ) as Record<string, unknown>
  return flatten(doc)
}

// zh：实测；en：measured。
const PATTERNS: Record<(typeof LOCALES)[number], RegExp> = {
  zh: /实测/,
  en: /\bmeasured\b/i,
}

/** 例外白名单：键路径 → 理由。只收否定的实测陈述（说「没测过」的话），
 *  或说得出测量依据的真话 —— 一句一个理由。 */
const ALLOWED: Record<(typeof LOCALES)[number], Record<string, string>> = {
  zh: {
    'deployments.error.noMeasurement':
      '否定句：告诉租户该配置「暂无当前实测数据」所以无法续费 —— 正是 gh #68 要的真话。',
    'landing.pricing.assumptionNote':
      '否定句：ADR-0074 规定「按需报价」行必须解释原因是平台还没有对应负载的实测数据。',
    'deployments.reserved.startup.interval':
      '真话：区间是 analytics_deploy_facts.cold_start_ms 实测样本的 min–max，不是手写常数；文案同时明说它不是 SLA。',
    'deploymentDetail.coldStart.estimate.interval':
      '真话：同一批实测冷启动样本的 min–max；部署详情只陈述历史观测，不承诺 SLA。',
    'deployments.reserved.refusalHint.cold_start_over_budget':
      '真话：这个拒绝的判据就是 analytics_deploy_facts.cold_start_ms 的 30 天实测窗口对上平台的冷启动预算（gh #296，ADR-0088）；数值由 wire 的 detail 原样上屏，文案自己不写数字。',
  },
  en: {
    'landing.pricing.assumptionNote':
      'Negated: ADR-0074 requires the Quote-on-demand row to say the platform has not measured that load yet.',
    'deployments.reserved.startup.interval':
      'True statement: the interval is the observed min–max of measured analytics_deploy_facts.cold_start_ms samples, not a hand-written constant; the copy also says it is not an SLA.',
    'deploymentDetail.coldStart.estimate.interval':
      'True statement: the same measured cold-start sample interval; the deployment detail reports history and promises no SLA.',
    'deployments.reserved.refusalHint.cold_start_over_budget':
      'True statement: this refusal is decided by the 30-day measured window over analytics_deploy_facts.cold_start_ms against the platform cold-start budget (gh #296, ADR-0088); the numbers reach the screen verbatim through the wire detail, the copy states none.',
  },
}

describe('对客文案不出现没测过的「实测」', () => {
  for (const locale of LOCALES) {
    it(`${locale}：整个对客 locale 不出现「实测」口径（白名单除外）`, () => {
      const allowed = ALLOWED[locale]
      const hits = entries(locale)
        .filter(([key, text]) => PATTERNS[locale].test(text) && !(key in allowed))
        .map(([key]) => key)
      expect(hits, `${locale} 的对客文案出现了没测过/没进白名单的「实测」口径：${hits.join('、')}`).toEqual([])
    })

    it(`${locale}：白名单里的键真实存在且确实命中`, () => {
      const map = new Map(entries(locale))
      for (const [key, reason] of Object.entries(ALLOWED[locale])) {
        expect(reason.trim().length, `${key} 的白名单理由是空的`).toBeGreaterThan(0)
        const text = map.get(key)
        expect(text, `${key} 已不在 locale 里 —— 把它从 ALLOWED 删掉`).toBeDefined()
        expect(
          PATTERNS[locale].test(text ?? ''),
          `${key} 不再说「实测」了 —— 把它从 ALLOWED 删掉`,
        ).toBe(true)
      }
    })
  }

  it('守卫不是空的：两个 locale 都有键，且两个 confidence 分支都还在', () => {
    for (const locale of LOCALES) {
      const keys = entries(locale).map(([key]) => key)
      expect(keys.length, `${locale} 的 locale 是空的，守卫会空转`).toBeGreaterThan(100)
      expect(keys).toContain('billing.estimate.confidenceEmpirical')
      expect(keys).toContain('billing.estimate.confidenceHeuristic')
    }
  })
})
