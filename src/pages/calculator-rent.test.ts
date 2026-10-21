// 自建月租纪律守卫（docs/landing-calculator.md §2.1，裁定 2026-10-18）。
//
// 页面上的自建月租只有一个来源：按**点估计中位数**取的公开挂牌点值（可复算：逐行样本、
// 基准月、FX 都在 §2.1），并且**允许读者改**。今天要防的退化是那对 2026-10-18 之前就存在
// 的派生系数 —— 月租 ×0.83 / ×1.39 把一个点值渲染成一个区间，那两个数没有任何来源，
// 读者按它们核不出任何东西，而它们比真实的挂牌跨度窄得多（看起来更精确）。
//
// 全仓那条扫的是**乘法语境**（`× 0.83` / `* 1.39`）而不是裸字面量：仓里本来就有同形的合法
// 数字（控制台空态那句 `acc 0.71 → 0.83`、`hero-endpoint.svg` 的路径坐标），裸字面量扫描会把
// 守卫变成噪声；乘法语境才是「拿点值派生第二个数」这个动作本身。
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(import.meta.dirname, '..')
const SELF = 'calculator-rent.test.ts'

/** 算账面的源码（跟着文件走：新增一个算账页面而漏进这张表时，本守卫要能被看见）。 */
const CODE_SURFACE: Record<string, string> = Object.fromEntries(
  ['Calculator.tsx', '../lib/tcoCalculator.ts', './landing/compare.tsx'].map((rel) => [
    rel,
    readFileSync(join(import.meta.dirname, rel), 'utf8'),
  ]),
)

const loadLocale = (locale: 'zh' | 'en') =>
  JSON.parse(readFileSync(join(SRC, 'locales', `${locale}.json`), 'utf8')) as {
    calculator: { shDetail: Record<string, string>; rentSource: Record<string, string> }
  }

/** 乘法语境：把租金（或任何数）乘/除这两个系数 = 那对派生区间回来了。 */
const DERIVES_A_SECOND_NUMBER = /[*×/]\s*(?:0\.83|1\.39)\b|\b(?:0\.83|1\.39)\s*[*×]/

describe('自建月租：没有第二个来源', () => {
  it('算账面的源码里不再有那两个无出处的派生系数', () => {
    for (const [file, text] of Object.entries(CODE_SURFACE)) {
      for (const coeff of ['0.83', '1.39']) {
        expect(text, `${file} 里出现了 ${coeff}`).not.toContain(coeff)
      }
    }
  })

  it('整个 src/ 里也没有把这两个系数搬回来当乘数', () => {
    const hits: string[] = []
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry)
        if (statSync(full).isDirectory()) {
          walk(full)
          continue
        }
        if (!/\.(ts|tsx)$/.test(entry) || entry === SELF) continue
        if (DERIVES_A_SECOND_NUMBER.test(readFileSync(full, 'utf8'))) hits.push(full.slice(SRC.length + 1))
      }
    }
    walk(SRC)
    expect(hits, `这两个系数又被当乘数用了：${hits.join('、')}`).toEqual([])
  })

  it('两份 locale 的月租明细只报一个数（可改），不再插值任何区间上下沿', () => {
    for (const locale of ['zh', 'en'] as const) {
      const rent = loadLocale(locale).calculator.shDetail.rent
      expect(rent).toContain('{{cards}}')
      expect(rent).toContain('{{rent}}')
      expect(rent, `${locale} 的月租明细里还有区间上下沿`).not.toMatch(/\{\{(lo|hi)\}\}/)
    }
  })

  it('两条来源文案都在，且都把基准月与汇率插值出来（不许写死数字）', () => {
    for (const locale of ['zh', 'en'] as const) {
      const sources = loadLocale(locale).calculator.rentSource
      expect(Object.keys(sources).sort()).toEqual(['magnitude', 'sampled'])
      for (const [kind, text] of Object.entries(sources)) {
        expect(text, `${locale}.${kind} 没有插值基准月`).toContain('{{month}}')
        expect(text, `${locale}.${kind} 没有插值汇率`).toContain('{{fx}}')
      }
    }
  })
})
