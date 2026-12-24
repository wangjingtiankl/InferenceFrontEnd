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

const BAN: Record<Locale, RegExp> = {
  zh: /端点|一价包期|上下架|首次唤醒|预付余额|包时全含|控制面|数据面|带宽|卡型|卡时|档位|一档|时长档|乘数|供应商|窗口|显存|卡数|每卡|租卡|选卡|GPU/,
  en: /endpoint|staging|prepaid balance|card-hours|control plane|data plane|bandwidth|\btier\b|multiplier|supplier|\bwindow\b|(?<!rate )\bcards?\b|\bGPU\b|\bVRAM\b/i,
}

const KEY_BAN = /gpu|vram|card/i

const ALLOWED: Record<string, string> = {}

const scan = (locale: Locale, ns: 'landing' | 'calculator'): string[] => {
  const doc = load(locale)
  const pattern = BAN[locale]
  return flatten(doc[ns], ns)
    .filter(([key]) => !(key in ALLOWED))
    .filter(([, text]) => pattern.test(text))
    .map(([key, text]) => `${key} :: ${text}`)
}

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
    expect(landing).toContain('landing.mechanism.stepImport.desc')
    expect(landing).toContain('landing.pricing.tableNote')
    expect(calculator).toContain('calculator.priceLabel')
    expect(calculator).toContain('calculator.machineCostLabel')
  })
})
