// 公开面费率卡的守卫（ADR-0052 §公开面，2026-10-21）。
//
// 公开面只发布「声明的负载 → 发布价」：档位、卡数、卡型、费率、乘数、窗口秒数一个都
// 不许出现在公开面的源码或产物里。这份测试就是那道守卫 —— 它可以在测试文件里写出
// 机器词汇（测试不入 bundle），但公开面自己的文件里一个字都不许有。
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

/** 机器词汇 —— 只存在于本测试里（测试不入 bundle）。 */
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

/**
 * 平台的能力档阶梯（24G / 48G / 80G / 96G / 80G-H）—— 运营方的卡时账本单位，
 * 公开面一律不许出现。
 *
 * 按**模式**匹配，不按字面量：旧闸门比的是带引号的 `'24G'`，于是同一个阶梯的
 * 另一种写法（`'24GB'`、`"≥24GB 显存"`）全部绕过，闸门在带着阶梯的文件上报 PASS。
 *
 * `'24GB'` 现在也在射程内：2026-10-24 自建侧的机器形态整体退役（读者只填
 * 「自己那套每月成本」一个数），那四个显存桶**不再有任何理由出现在公开面** ——
 * 它们本来就是平台自己的档位阶梯，印在公开页上等于把我们的能力表发了出去。
 */
const BAND_KEY_PATTERN = /(?<![A-Za-z0-9])(?:24|48|80|96)\s*G(?:B)?(?![A-Za-z0-9])/i

/** 公开面的源码文件 —— 这些文件里不许出现任何机器事实。 */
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
    // 点位引用的每一个价类都存在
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
    // 4B 向上取整到 7B 那一档，7B 也在那一档 —— 同一档，同一个答案。
    // 3-7B 档平台没有实测（ADR-0074），所以这一档**没有发布价**：页面写「按需报价」。
    const four = publicTierPrices(workload(4, 32768, 8))
    const seven = publicTierPrices(workload(7, 32768, 8))
    const three = publicTierPrices(workload(3, 32768, 8))
    expect(four).toEqual([])
    expect(seven).toEqual([])
    // ≤3B 那一档平台背得动（32K / 8 并发），有价。
    expect(three.map((p) => p.cents).length).toBeGreaterThan(0)
    expect(three.map((p) => p.cents)).not.toEqual(seven.map((p) => p.cents))
  })

  it('有价的那几档里，更大的负载不会更便宜（规模轴上单调不降）', () => {
    const ladder = PUBLIC_RATE_CARD.sizeLadder
    const months = ladder.map((sizeB) => publicPriceCents(workload(sizeB, 32768, 8), 'month'))
    // 没有实测的档位没有价格（undefined）—— 单调性只在有价的那几档之间成立。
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
      // 同一行在自己的假设下 = 同负载按假设取价
      expect(row.map((p) => p.cents)).toEqual(
        publicTierPrices(workload(sizeB, 32768, 8)).map((p) => p.cents),
      )
      // 有价的行给满四档；平台没有实测的档位**一档都不给**（页面写「按需报价」，
      // 不猜价 —— ADR-0074）。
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
    // 标签取区间上界：它必须在阶梯上，且逐条递增
    for (const interval of intervals) expect(PUBLIC_RATE_CARD.sizeLadder).toContain(interval.maxSizeB)
    for (let i = 1; i < intervals.length; i += 1) {
      expect(intervals[i]!.maxSizeB).toBeGreaterThan(intervals[i - 1]!.maxSizeB)
    }
    // 每一档都落进恰好一个区间（区间 = 阶梯的连续切分），且那一档的价等于这个区间的价 ——
    // 合并只是把同一行数字抄一遍的档并进一个区间，不改任何一个规格的公开价。
    for (const sizeB of PUBLIC_RATE_CARD.sizeLadder) {
      const owner = intervals.find((interval) => interval.maxSizeB >= sizeB)
      expect(owner, `${sizeB}B 没有落进任何一个区间`).toBeDefined()
      expect(publicSizeRowPrices(sizeB).map((p) => p.cents)).toEqual(owner!.prices.map((p) => p.cents))
    }
  })

  it('相邻两个区间的价不相同（价散开了就合并不了——不许留下两行一样的数字）', () => {
    const intervals = publicSizeIntervals()
    for (let i = 1; i < intervals.length; i += 1) {
      expect(intervals[i]!.prices.map((p) => p.cents)).not.toEqual(intervals[i - 1]!.prices.map((p) => p.cents))
    }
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
      // 档位阶梯按模式匹配（见 BAND_KEY_PATTERN 的注释）：字面量比较会漏掉
      // '24GB' 与 "≥24GB 显存" 这两种写法，闸门就会在带着阶梯的文件上报 PASS。
      source.split('\n').forEach((line, index) => {
        expect(BAND_KEY_PATTERN.test(line), `${file}:${index + 1} 出现了平台档位键`).toBe(false)
      })
    }
  })

  it('档位模式真的能抓住旧闸门漏掉的那几种写法', () => {
    // 旧闸门只比 "'24G'" 这种带引号的字面量，所以下面几种写法它一个都抓不住。
    expect(BAND_KEY_PATTERN.test("'80G-H'")).toBe(true)
    expect(BAND_KEY_PATTERN.test('"24G"')).toBe(true)
    expect(BAND_KEY_PATTERN.test('≥24GB 显存 · 数据中心级')).toBe(true)
    expect(BAND_KEY_PATTERN.test('24 GB VRAM')).toBe(true)
    // 读者自己那张卡的显存桶也退役了 —— 它同样是那个阶梯的另一种写法。
    expect(BAND_KEY_PATTERN.test("'24GB'")).toBe(true)
    // 闸门不是「见到 G 就红」：无关的规格数字照常过关。
    expect(BAND_KEY_PATTERN.test("'7B'")).toBe(false)
    expect(BAND_KEY_PATTERN.test('32K')).toBe(false)
    expect(BAND_KEY_PATTERN.test('2,048')).toBe(false)
  })
})

// ── locale 文案也归这道闸管 ────────────────────────────────────────────
// zh.json / en.json 是整本静态 import 进 bundle 的（src/i18n/index.ts 静态引入 zh.json +
// en.json，src/main.tsx 引入 @/i18n），所以文案里的一行字跟着落地页一起发出去。
// 卡型名的真源是后端的 pricing 表：console 没有 GPU 目录客户端（GET /gpu/catalog 已无
// console 消费者），文案里再抄一份 SKU 就是一份会烂掉的影子数据（ADR-0052 §公开面）。
// 档位键（24G / 48G / 80G / 96G / 80G-H）是运营方的卡时账本单位（ADR-0041），console 拥有它，
// 所以放行；公开面（landing.* / calculator.*）发布的是「负载 → 发布价」，形状里没有档位。
const LOCALE_FILES = ['en.json', 'zh.json']

/** locale 里的一个字符串位置：JSON 路径 + 文本 + 它是键名还是值。 */
interface LocaleEntry {
  path: string
  text: string
  kind: 'key' | 'value'
}

/** 卡身份与机器字段名 —— 任何命名空间（公开面或 console）的文案里一律不许出现。 */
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

/** token 边界：左右都不是字母数字 —— L20 不命中 L200，H20 不命中 H200。 */
const LOCALE_BANNED_PATTERNS = LOCALE_BANNED_TOKENS.map((token) => ({
  token,
  pattern: new RegExp(`(?<![A-Za-z0-9])${token}(?![A-Za-z0-9])`, 'i'),
}))

/** RTX 是家族前缀（RTX-40 / RTX 4090 / RTX 4090D / RTX A6000 / RTX4090 都算）：左边不是字母数字即可。 */
const RTX_FAMILY_PATTERN = /(?<![A-Za-z0-9])RTX/i

/** 档位（24G / 48G / 80G / 96G / 80G-H，含 24GB / 80 GB 这类写法）—— 公开面不许出现。 */
const LOCALE_BAND_PATTERN = /(?<![A-Za-z0-9])(?:24|48|80|96)\s*G(?:B)?(?![A-Za-z0-9])/i

/** 公开面命名空间：发布形状不带档位。 */
const PUBLIC_NAMESPACES: readonly string[] = ['landing', 'calculator']

/** 读一本 locale，摊平成「JSON 路径 → 文本」清单（键名与值都收：键名也是发出去的文案）。 */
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

// ── console 源码里的卡身份也不许出现 ──────────────────────────────────
// locale 是整本进 bundle 的，源码里的内联兜底文案（t(key, { defaultValue })）同样
// 进 bundle —— 卡名一旦写进源码，落地页的产物里就带着它（ADR-0052 §公开面）。
// 卡身份的真源在后端的 pricing 表，console 没有 GPU 目录客户端，写死就是影子数据。
// 机器字段名只禁在文案里：源码注释提到 wire 字段名是合法的（错误文案样例）。

/** 机器字段名（只禁在文案里）。 */
const MACHINE_FIELD_TOKENS = ['gpuType', 'gpuCount', 'pricePerGpuSecond', 'pricePerGpuHour']

/** 卡身份 —— 文案与源码里都不许出现。 */
const CARD_IDENTITY_TOKENS = LOCALE_BANNED_TOKENS.filter(
  (token) => !MACHINE_FIELD_TOKENS.includes(token),
)

/** 卡身份的匹配模式 —— locale 扫描与源码扫描共用一份。 */
const CARD_IDENTITY_PATTERNS = LOCALE_BANNED_PATTERNS.filter(({ token }) =>
  CARD_IDENTITY_TOKENS.includes(token),
)

/** src/ 下的源码文件 —— 跳过测试（测试里放服务端原文）与生成的 openapi 类型。 */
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

/** 仓库根（src/lib 的上上级）—— 报告用相对路径。 */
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
