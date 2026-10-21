// 「同一概念一个词」守卫 —— 公开面的 house vocabulary（docs/landing-copy.md §1 规则 9 的另一半）。
//
// 事故形态：一个概念在公开面上出现两种说法，读者得自己认出它们是同一件事 ——
// 「时长」叫 term 又叫 window、「我们的价」叫 published price 又叫 what that workload costs、
// 「接口」叫 API 又叫 endpoint。编译器不报错、lint 不报错、快照也不报错，
// 代价全落在读者身上：他在两句话之间做一次翻译。
//
// 与 `landing-pitch-copy.test.ts` 的分工（两份不重叠）：
//   · 那份管**已退役**的推销措辞（端点 / 一价包期 / 上下架 / 卡时费率…）——不许回来。
//   · 这份管**在用的词**的同义写法：规范说法定了，同义词一律不许再来。
// 判据仍是 §1 规则 9 的那条线：**同一件事只留一个说法**；读者自己那侧的行业口径不在这张表里。
//
// ⚠ 闸的边界要说清：它只管这张表圈定的同义词，不是同义词探测器 —— 换个没列进来的说法它看不见。
// 发现同义词时：**改回规范说法**（改文案），不要往表里加白名单 —— 白名单是键级的例外，不是词的开路条。
//
// 例外（键级）：读者**自己那侧**的说法与本概念无关，必须留着 ——
// `landing.compare.self.ops` 的冷启动是自建机房的启动等待，`calculator.sh.coldStart` 与
// `calculator.footnote` 的冷启动是自建侧的基准项。我们侧的「第一次唤醒」不许写成冷启动。
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const
type Locale = (typeof LOCALES)[number]

const load = (locale: Locale) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../locales', `${locale}.json`), 'utf8')) as Record<string, unknown>

/** 摊平成 `landing.pricing.tierPicker` 这样的键路径：概念预算按 key 记，不按整本 JSON 记。 */
function flatten(node: unknown, prefix = ''): Array<[string, string]> {
  if (typeof node === 'string') return prefix ? [[prefix, node]] : []
  if (Array.isArray(node)) return node.flatMap((item, i) => flatten(item, `${prefix}.${i}`))
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key))
  return []
}

/**
 * 一个概念 = 一个规范说法 + 一组同义写法（禁）+ 键级例外。
 * 例外里的键必须真的含那个词 —— 断言会验这一点：例外过期了就该删掉，不该让它一直挂着。
 */
type Concept = {
  /** 概念的中文说明（给人读） */
  concept: string
  /** 规范说法：zh / en。用来对着读，不做断言（断言同义写法就够了，钉死文案是另一种东西）。 */
  canonical: { zh: string; en: string }
  /** 同义写法：出现即红。 */
  banned: { zh: RegExp; en: RegExp }
  /** 键级例外：这个键在说另一件事（读者自己那侧 / 画面本身）。 */
  except?: string[]
}

export const CONCEPTS: Concept[] = [
  {
    concept: '读者自选的那一段（落地页的价格表 / 算账页的时长）',
    canonical: { zh: '时长', en: 'term' },
    banned: { zh: /时长窗|期间|档期/, en: /\bduration\b|\bspan\b/i },
  },
  {
    concept: '公开面发布的那个价（与控制台的报价不是一件事）',
    canonical: { zh: '发布价', en: 'published price' },
    banned: { zh: /公开价(?!目表)/, en: /listed price|public price/i },
  },
  {
    concept: '公开价的性质（起价，承诺在控制台）',
    canonical: { zh: '起价', en: 'starting price' },
    banned: { zh: /底价|最低价|参考价/, en: /floor price|list price/i },
  },
  {
    concept: '我们侧的第一次唤醒（读者自建侧的冷启动是另一件事）',
    canonical: { zh: '第一次唤醒', en: 'the first wake-up' },
    banned: { zh: /冷启动|首次唤醒|首次冷启动/, en: /cold start|first cold start/i },
    except: ['landing.compare.self.ops', 'calculator.sh.coldStart', 'calculator.footnote'],
  },
  {
    concept: '读者声明的那份负载（公开价格模型的单位）',
    canonical: { zh: '负载', en: 'workload' },
    banned: { zh: /工作负载/, en: /work load/i },
  },
  {
    concept: '闲置那天的价照样算（已退役的「空闲不花钱」不许回来）',
    canonical: { zh: '闲置那天也在价里', en: 'an idle day is a billed day' },
    banned: { zh: /空闲不花钱|空闲免费|闲置不计费|停机不计费/, en: /idle free|no idle fee|idle time is free/i },
  },
]

/** 扫一份文档里某概念的同义写法；文档由调用方给（探针要往里注入样例词）。 */
export const scan = (doc: Record<string, unknown>, locale: Locale, concept: Concept): string[] => {
  const pattern = concept.banned[locale]
  const except = new Set(concept.except ?? [])
  return ['landing', 'calculator']
    .flatMap((ns) => flatten(doc[ns], ns))
    .filter(([key]) => !except.has(key))
    .filter(([, text]) => pattern.test(text))
    .map(([key, text]) => `${key} :: ${text}`)
}

describe('公开面：同一概念只留一个说法', () => {
  for (const concept of CONCEPTS) {
    for (const locale of LOCALES) {
      it(`${locale}：${concept.concept}（规范说法 ${concept.canonical[locale]}）`, () => {
        const hits = scan(load(locale), locale, concept)
        expect(
          hits,
          `${locale} 公开面出现了「${concept.canonical[locale]}」的同义写法：${hits.join(' / ')}`,
        ).toEqual([])
      })
    }
  }

  it('例外不是万能钥匙：每个例外键在两种语言里都必须真的含那个词', () => {
    for (const concept of CONCEPTS) {
      for (const key of concept.except ?? []) {
        for (const locale of LOCALES) {
          const doc = load(locale)
          const [ns = '', ...rest] = key.split('.')
          let node: unknown = doc[ns]
          for (const part of rest) node = (node as Record<string, unknown>)?.[part]
          expect(typeof node, `${locale} 的 ${key} 不是字符串键`).toBe('string')
          expect(
            concept.banned[locale].test(node as string),
            `${locale} 的 ${key} 已经不含那个词了 —— 这条例外该删`,
          ).toBe(true)
        }
      }
    }
  })

  it('扫描真的读到了两个公开命名空间（防改名后空转）', () => {
    const doc = load('zh')
    const keys = ['landing', 'calculator'].flatMap((ns) => flatten(doc[ns], ns).map(([key]) => key))
    expect(keys).toContain('landing.pricing.tierPicker')
    expect(keys).toContain('calculator.tierLabel')
    expect(keys).toContain('landing.compare.ours.ops')
  })
})
