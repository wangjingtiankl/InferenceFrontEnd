import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const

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

const PATTERNS: Record<(typeof LOCALES)[number], RegExp> = {
  zh: /实测/,
  en: /\bmeasured\b/i,
}

const ALLOWED: Record<(typeof LOCALES)[number], Record<string, string>> = {
  zh: {
    'deployments.error.noMeasurement':
      '否定句：告诉租户该配置「暂无当前实测数据」所以无法续费 —— 正是 gh #68 要的真话。',
    'deployments.reserved.startup.interval':
      '真话：区间是 analytics_deploy_facts.cold_start_ms 实测样本的 min–max，不是手写常数；文案同时明说它不是 SLA。',
    'deploymentDetail.coldStart.estimate.interval':
      '真话：同一批实测冷启动样本的 min–max；部署详情只陈述历史观测，不承诺 SLA。',
    'training.price.empirical':
      '真话：TrainingCostEstimate.confidence=empirical 只在尺寸表吞吐被明确标为实测时出现；文案同时说明提交时重新计价。',
    'training.price.quoteUnavailable':
      '否定句：QUOTE_UNAVAILABLE 只在该版本无法定价时出现；文案陈述的是「尚未实测定价」这一缺失状态，不冒称已有实测。',
    'training.price.quoteSizingMissing':
      '否定句：SIZING_ENTRY_NOT_FOUND 表示尺寸表没有覆盖该规模；文案陈述的是「尚未实测」的缺失状态。',
    'deployments.pickVersion.unmeasuredNotice':
      '否定句：no_measurement 拒绝码只在该版本没有实测数据时出现；文案陈述的正是这一缺失状态。',
    'deployments.reserved.refusalHint.no_measurement':
      '否定句：no_measurement 拒绝码只在该版本没有实测数据时出现；文案陈述的正是这一缺失状态，不冒称已有实测。',
    'deployments.reserved.refusalHint.cold_start_over_budget':
      '真话：这个拒绝的判据就是 analytics_deploy_facts.cold_start_ms 的 30 天实测窗口对上平台的冷启动预算（gh #296，ADR-0564）；文案只提实测历史这一事实，不写数字。',
    'dedicated.metrics.tpsAt':
      '真话：数值是 dedicated profile 的 verifiedSingleStreamTps 实测回填（与 TTFT 同批、同一上下文测得），限定语只标明测得的上下文，不承诺 SLA。',
    'dedicated.metrics.ttftAt':
      '真话：数值是 verifiedTtftMs 实测回填（与单流 TPS 同批、同一上下文测得），限定语只标明测得的上下文。',
    'deployments.reserved.ttftContextHint':
      '真话：说明卡片 TTFT/TPS 数值均为对应上下文下的实测回填，并提示首字耗时随提示长度增长。',
    'landing.trial.recordIntro':
      '真话：页面明确把这两条标为 Togence 内部试验的实际运行记录、与合成示例分开呈现，并明说暂无可公开的真实业务同题记录，不冒称客户案例或 benchmark。',
    'landing.trial.recordLink':
      '真话：链接文案只指向同一批内部试验实测记录，并标注与合成示例分开，不承诺效果。',
    'landing.trial.recordA.source':
      '真话：只是内部试验归档文件的标题出处引用，该归档为实际运行记录，文案不据此宣称可复现的性能结论。',
    'landing.trial.recordB.source':
      '真话：只是内部试验归档报告的出处引用并给出章节范围，文案不据此宣称可复现的性能结论。',
  },
  en: {
    'deployments.reserved.startup.interval':
      'True statement: the interval is the observed min–max of measured analytics_deploy_facts.cold_start_ms samples, not a hand-written constant; the copy also says it is not an SLA.',
    'deploymentDetail.coldStart.estimate.interval':
      'True statement: the same measured cold-start sample interval; the deployment detail reports history and promises no SLA.',
    'training.price.empirical':
      'True statement: TrainingCostEstimate.confidence=empirical is emitted only when the sizing-row throughput is explicitly measured; the copy also says the amount is re-priced at submission.',
    'training.price.quoteUnavailable':
      'Negative statement: QUOTE_UNAVAILABLE fires only when the version cannot be priced; the copy states the missing measured pricing, claiming no measurement exists.',
    'training.price.quoteSizingMissing':
      'Negative statement: SIZING_ENTRY_NOT_FOUND means no sizing row covers this size; the copy states the unmeasured state.',
    'deployments.pickVersion.unmeasuredNotice':
      'Negative statement: the no_measurement refusal fires only when the version has no measured data; the copy states exactly that missing state.',
    'deployments.reserved.refusalHint.no_measurement':
      'Negative statement: the no_measurement refusal fires only when the version has no measured data; the copy states exactly that missing state.',
    'deployments.reserved.refusalHint.cold_start_over_budget':
      'True statement: this refusal is decided by the 30-day measured window over analytics_deploy_facts.cold_start_ms against the platform cold-start budget (gh #296, ADR-0564); the copy cites the measured history fact and states no numbers.',
    'dedicated.metrics.tpsAt':
      'True statement: the value is the measured verifiedSingleStreamTps backfill taken at one context (same batch as TTFT); the qualifier only names that context and promises no SLA.',
    'dedicated.metrics.ttftAt':
      'True statement: the value is the measured verifiedTtftMs backfill taken at one context (same batch as single-stream TPS); the qualifier only names that context.',
    'deployments.reserved.ttftContextHint':
      'True statement: explains that card TTFT/TPS figures are measured at the stated context and that time-to-first-token grows with prompt length.',
    'landing.trial.recordIntro':
      'True statement: the page labels both records as actual internal Togence trial runs, kept separate from the synthetic examples, and states no real business record is public yet; no customer case or benchmark claim.',
    'landing.trial.recordLink':
      'True statement: the link only points to the same internal measured records, labelled as separate from the synthetic examples; no outcome promised.',
    'landing.trial.recordB.source':
      'True statement: a source citation of the internal trial archive report with its section range; the copy draws no reproducible performance conclusion from it.',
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
