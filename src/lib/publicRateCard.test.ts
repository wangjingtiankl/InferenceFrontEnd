import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PUBLIC_RATE_CARD } from './publicRateCard.generated'
import {
  publicClassKey,
  publicPointIndex,
  publicPriceCents,
  publicSizeIntervals,
  publicSizeRowPrices,
  publicStartingPrices,
  publicTierPrices,
  type PublicWorkload,
} from './publicRateCard'

const MACHINE_VOCABULARY = [
  'A100',
  'A800',
  'A10G',
  'H100',
  'H800',
  'L40S',
  'H20',
  'pricePerGpuSecond',
  'pricePerGpuHour',
  'gpuType',
  'gpuCount',
]

const BAND_KEY_PATTERN = /(?<![A-Za-z0-9])(?:24|48|80|96)\s*G(?:B)?(?![A-Za-z0-9])/i

const PUBLIC_SURFACE_FILES = [
  'src/lib/publicRateCard.ts',
  'src/lib/publicRateCard.generated.ts',
  'src/lib/tcoCalculator.ts',
  'src/pages/Calculator.tsx',
  'src/pages/landing/pricing.tsx',
  'src/pages/landing/compare.tsx',
  'src/pages/landing/hero.tsx',
]

describe('公开面的价格真源 —— 平台自己生成的费率卡', () => {
  it('价类是不透明的：只有 c1…cN 的键，不泄露是哪一档、几张卡', () => {
    const keys = Object.keys(PUBLIC_RATE_CARD.classes)
    expect(keys.length).toBeGreaterThan(0)
    for (const key of keys) {
      expect(key, `价类键 ${key} 不是不透明键`).toMatch(/^c\d+$/)
    }
    for (const point of PUBLIC_RATE_CARD.points) {
      if (point === null) continue
      expect(keys).toContain(point)
    }
  })

  it('每个价类在四个时长窗上都有全含价（缺一窗 = 半张表）', () => {
    for (const [key, prices] of Object.entries(PUBLIC_RATE_CARD.classes)) {
      for (const tier of ['day', 'week', 'month', 'quarter'] as const) {
        expect(prices[tier], `${key}.${tier} 缺发布价`).toBeTypeOf('number')
        expect(prices[tier]).toBeGreaterThan(0)
      }
    }
  })

  it('点位下标与阶梯布局一致（改布局会在这里露馅）', () => {
    const { sizeLadder, contextLadder, concurrencyLadder } = PUBLIC_RATE_CARD
    expect(PUBLIC_RATE_CARD.points).toHaveLength(sizeLadder.length * contextLadder.length * concurrencyLadder.length)
    expect(publicPointIndex(0, 0, 0)).toBe(0)
    expect(publicPointIndex(1, 0, 0)).toBe(contextLadder.length * concurrencyLadder.length)
    expect(publicPointIndex(0, 1, 0)).toBe(concurrencyLadder.length)
    expect(publicPointIndex(0, 0, 1)).toBe(1)
  })
})

describe('负载 → 发布价', () => {
  const workload = (modelSizeB: number, contextTokens: number, peakConcurrency: number): PublicWorkload => ({
    modelSizeB,
    contextTokens,
    peakConcurrency,
  })

  it('规格向上取整：4B 与 7B 落在同一档（3-7B），那一档平台没有实测 ⇒ 没有发布价', () => {
    const four = publicTierPrices(workload(4, 32768, 8))
    const seven = publicTierPrices(workload(7, 32768, 8))
    const three = publicTierPrices(workload(3, 32768, 8))
    expect(four).toEqual([])
    expect(seven).toEqual([])
    expect(three.map((p) => p.cents).length).toBeGreaterThan(0)
    expect(three.map((p) => p.cents)).not.toEqual(seven.map((p) => p.cents))
  })

  it('有价的那几档里，更大的负载不会更便宜（规模轴上单调不降）', () => {
    const ladder = PUBLIC_RATE_CARD.sizeLadder
    const months = ladder.map((sizeB) => publicPriceCents(workload(sizeB, 32768, 8), 'month'))
    const priced = months.filter((cents): cents is number => cents !== undefined)
    expect(priced.length).toBeGreaterThan(0)
    for (let i = 1; i < priced.length; i += 1) {
      expect(priced[i], '有价的那几档里更大的负载更便宜了').toBeGreaterThanOrEqual(priced[i - 1] as number)
    }
  })

  it('装不下的负载没有发布价（不猜数：页面退回「按需报价」）', () => {
    const huge = workload(200, 262_144, 64)
    expect(publicClassKey(huge)).toBeNull()
    expect(publicTierPrices(huge)).toEqual([])
    expect(publicPriceCents(huge, 'month')).toBeUndefined()
  })

  it('起价取全体价类的最小值（不同档之间价格不单调，取错会漏掉最便宜的那档）', () => {
    const starting = publicStartingPrices()
    expect(starting).not.toBeNull()
    const days = Object.values(PUBLIC_RATE_CARD.classes).map((c) => c.day)
    const months = Object.values(PUBLIC_RATE_CARD.classes).map((c) => c.month)
    expect(starting?.day).toBe(Math.min(...days))
    expect(starting?.month).toBe(Math.min(...months))
  })

  it('落地页价目表的每一行都在表头声明的假设下取价（表与计算器同源）', () => {
    for (const sizeB of PUBLIC_RATE_CARD.sizeLadder) {
      const row = publicSizeRowPrices(sizeB)
      expect(row.map((p) => p.cents)).toEqual(
        publicTierPrices(workload(sizeB, 32768, 8)).map((p) => p.cents),
      )
      if (row.length > 0) expect(row.map((p) => p.tier)).toEqual(['day', 'week', 'month', 'quarter'])
      else expect(row).toEqual([])
    }
  })
})

describe('价目表的行 —— 相邻同价档合并成一个规格区间', () => {
  it('每一档都落进且只落进一个区间，区间的标签是上界，区间内的价就是那一档的价', () => {
    const intervals = publicSizeIntervals()
    expect(intervals.length).toBeGreaterThan(0)
    expect(intervals.length).toBeLessThanOrEqual(PUBLIC_RATE_CARD.sizeLadder.length)
    for (const interval of intervals) expect(PUBLIC_RATE_CARD.sizeLadder).toContain(interval.maxSizeB)
    for (let i = 1; i < intervals.length; i += 1) {
      expect(intervals[i]!.maxSizeB).toBeGreaterThan(intervals[i - 1]!.maxSizeB)
    }
    for (const sizeB of PUBLIC_RATE_CARD.sizeLadder) {
      const owner = intervals.find((interval) => interval.maxSizeB >= sizeB)
      expect(owner, `${sizeB}B 没有落进任何一个区间`).toBeDefined()
      expect(publicSizeRowPrices(sizeB).map((p) => p.cents)).toEqual(owner!.prices.map((p) => p.cents))
    }
  })

  it('相邻两个有价区间的价不相同（价散开了就合并不了——不许留下两行一样的数字）', () => {
    const intervals = publicSizeIntervals().filter((interval) => interval.prices.length > 0)
    for (let i = 1; i < intervals.length; i += 1) {
      expect(intervals[i]!.prices.map((p) => p.cents)).not.toEqual(intervals[i - 1]!.prices.map((p) => p.cents))
    }
  })

  it('没有发布价的常见规模逐行保留，不合并成一个看不出档位的「按需报价」', () => {
    const rows = publicSizeIntervals()
    expect(rows.map((row) => row.maxSizeB)).toEqual([3, 7, 13, 30, 40, 60])
    expect(rows.slice(1).every((row) => row.prices.length === 0)).toBe(true)
  })

  it('区间比阶梯短（阶梯上今天有同价档，合并才有意义）', () => {
    expect(publicSizeIntervals().length).toBeLessThan(PUBLIC_RATE_CARD.sizeLadder.length)
  })
})

describe('守卫：公开面不出现任何机器事实', () => {
  it('公开面的源码文件里没有档位键、卡型名、费率字段', () => {
    for (const file of PUBLIC_SURFACE_FILES) {
      const source = readFileSync(resolve(process.cwd(), file), 'utf8')
      for (const token of MACHINE_VOCABULARY) {
        expect(source.includes(token), `${file} 里出现了机器事实「${token}」`).toBe(false)
      }
      source.split('\n').forEach((line, index) => {
        expect(BAND_KEY_PATTERN.test(line), `${file}:${index + 1} 出现了平台档位键`).toBe(false)
      })
    }
  })

  it('档位模式真的能抓住旧闸门漏掉的那几种写法', () => {
    expect(BAND_KEY_PATTERN.test("'80G-H'")).toBe(true)
    expect(BAND_KEY_PATTERN.test('"24G"')).toBe(true)
    expect(BAND_KEY_PATTERN.test('≥24GB 显存 · 数据中心级')).toBe(true)
    expect(BAND_KEY_PATTERN.test('24 GB VRAM')).toBe(true)
    expect(BAND_KEY_PATTERN.test("'24GB'")).toBe(true)
    expect(BAND_KEY_PATTERN.test("'7B'")).toBe(false)
    expect(BAND_KEY_PATTERN.test('32K')).toBe(false)
    expect(BAND_KEY_PATTERN.test('2,048')).toBe(false)
  })
})

const LOCALE_FILES = ['en.json', 'zh.json']

interface LocaleEntry {
  path: string
  text: string
  kind: 'key' | 'value'
}

const LOCALE_BANNED_TOKENS = [
  'A100',
  'A800',
  'A10G',
  'H100',
  'H800',
  'H20',
  'L20',
  'L40S',
  'gpuType',
  'gpuCount',
  'pricePerGpuSecond',
  'pricePerGpuHour',
]

const LOCALE_BANNED_PATTERNS = LOCALE_BANNED_TOKENS.map((token) => ({
  token,
  pattern: new RegExp(`(?<![A-Za-z0-9])${token}(?![A-Za-z0-9])`, 'i'),
}))

const RTX_FAMILY_PATTERN = /(?<![A-Za-z0-9])RTX/i

const LOCALE_BAND_PATTERN = /(?<![A-Za-z0-9])(?:24|48|80|96)\s*G(?:B)?(?![A-Za-z0-9])/i

const PUBLIC_NAMESPACES: readonly string[] = ['landing', 'calculator']

const localeEntries = (file: string): LocaleEntry[] => {
  const root = JSON.parse(
    readFileSync(join(import.meta.dirname, '../locales', file), 'utf8'),
  ) as unknown
  const entries: LocaleEntry[] = []
  const walk = (node: unknown, path: string): void => {
    if (typeof node === 'string') {
      entries.push({ path, text: node, kind: 'value' })
      return
    }
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${path}.${index}`))
      return
    }
    if (node && typeof node === 'object') {
      for (const [key, item] of Object.entries(node)) {
        const childPath = path ? `${path}.${key}` : key
        entries.push({ path: childPath, text: key, kind: 'key' })
        walk(item, childPath)
      }
    }
  }
  walk(root, '')
  return entries
}

describe('守卫：locale 文案不出现机器事实', () => {
  it('卡型名与机器字段名不出现在任何命名空间的文案里', () => {
    const violations: string[] = []
    for (const file of LOCALE_FILES) {
      for (const entry of localeEntries(file)) {
        for (const { token, pattern } of LOCALE_BANNED_PATTERNS) {
          if (pattern.test(entry.text)) {
            violations.push(`${file} · ${entry.path} · ${entry.kind} 命中「${token}」`)
          }
        }
        if (RTX_FAMILY_PATTERN.test(entry.text)) {
          violations.push(`${file} · ${entry.path} · ${entry.kind} 命中「RTX」`)
        }
      }
    }
    expect(violations, `locale 文案里出现了机器事实：\n${violations.join('\n')}`).toEqual([])
  })

  it('档位不出现在公开面（landing.* / calculator.*）的文案里', () => {
    const violations: string[] = []
    for (const file of LOCALE_FILES) {
      for (const entry of localeEntries(file)) {
        const namespace = entry.path.split('.')[0] ?? ''
        if (!PUBLIC_NAMESPACES.includes(namespace)) continue
        if (LOCALE_BAND_PATTERN.test(entry.text)) {
          violations.push(`${file} · ${entry.path} · ${entry.kind} 命中档位`)
        }
      }
    }
    expect(violations, `公开面文案里出现了档位：\n${violations.join('\n')}`).toEqual([])
  })
})


const MACHINE_FIELD_TOKENS = ['gpuType', 'gpuCount', 'pricePerGpuSecond', 'pricePerGpuHour']

const CARD_IDENTITY_TOKENS = LOCALE_BANNED_TOKENS.filter(
  (token) => !MACHINE_FIELD_TOKENS.includes(token),
)

const CARD_IDENTITY_PATTERNS = LOCALE_BANNED_PATTERNS.filter(({ token }) =>
  CARD_IDENTITY_TOKENS.includes(token),
)

const consoleSourceFiles = (): string[] => {
  const srcRoot = join(import.meta.dirname, '..')
  const files: string[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(path)
      } else if (/\.tsx?$/.test(entry.name) && !/\.(test|spec)\.tsx?$/.test(entry.name)) {
        files.push(path)
      }
    }
  }
  walk(srcRoot)
  return files.filter((file) => !file.endsWith(join('types', 'openapi.d.ts')))
}

const REPO_ROOT = join(import.meta.dirname, '..', '..')

describe('守卫：console 源码里不出现卡身份', () => {
  it('卡型名不出现在 console 的源码文案里', () => {
    const violations: string[] = []
    for (const file of consoleSourceFiles()) {
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, index) => {
          for (const { token, pattern } of CARD_IDENTITY_PATTERNS) {
            if (pattern.test(line)) {
              violations.push(`${relative(REPO_ROOT, file)}:${index + 1} 命中「${token}」`)
            }
          }
          if (RTX_FAMILY_PATTERN.test(line)) {
            violations.push(`${relative(REPO_ROOT, file)}:${index + 1} 命中「RTX」`)
          }
        })
    }
    expect(violations, `console 源码里出现了卡身份：\n${violations.join('\n')}`).toEqual([])
  })
})
