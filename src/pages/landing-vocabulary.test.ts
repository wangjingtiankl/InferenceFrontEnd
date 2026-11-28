import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const LOCALES = ['zh', 'en'] as const
type Locale = (typeof LOCALES)[number]

const load = (locale: Locale) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../locales', `${locale}.json`), 'utf8')) as Record<string, unknown>

function flatten(node: unknown, prefix = ''): Array<[string, string]> {
  if (typeof node === 'string') return prefix ? [[prefix, node]] : []
  if (Array.isArray(node)) return node.flatMap((item, i) => flatten(item, `${prefix}.${i}`))
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key))
  return []
}

type Concept = {
  concept: string
  canonical: { zh: string; en: string }
  banned: { zh: RegExp; en: RegExp }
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
