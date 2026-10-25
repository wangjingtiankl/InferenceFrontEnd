// 自建侧的输入纪律守卫（docs/landing-calculator.md §2.1，裁定 2026-10-18，
// 2026-10-24「自建侧机器形态退役」后重写）。
//
// 自建侧现在只有**一个数**：读者自己那套每月要花多少钱。没有卡型、没有卡数、没有每卡
// 月租、没有挂牌点值 —— 读者填的是他自己的数，我们不再替他取数。于是：
//   ① 取数机制整体退场（点值表 / 来源等级 / 基准月 / FX）不许从任何一处回来；
//   ② 派生系数不许回来：那对 2026-10-18 之前就存在的 `×0.83` / `×1.39` 把一个点值
//      渲染成一个区间，那两个数没有任何来源，读者按它们核不出任何东西；
//   ③ 读者侧的数字不许有第二个来源 —— 屏上出现的每一个数都能在明细里被复算。
//
// 全仓那条扫的是**乘法语境**（`× 0.83` / `* 1.39`）而不是裸字面量：仓里本来就有同形的合法
// 数字（控制台空态那句 `acc 0.71 → 0.83`、SVG 里的路径坐标），裸字面量扫描会把
// 守卫变成噪声；乘法语境才是「拿点值派生第二个数」这个动作本身。
//
// ⚠ 这份守卫扫的是**形状**（源码里的键 / 常量 / 输入框）与**取数机制**，不是文案里的
// 机器词汇 —— 那些词由 `landing-pitch-copy.test.ts` 管（locale 是整本进 bundle 的，
// 读者看得见）；源码注释里写明「我们不说这些词」是合法的。
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(import.meta.dirname, '..')
const SELF = 'calculator-selfhost-cost.test.ts'

/** 算账面的源码（跟着文件走：新增一个算账页面而漏进这张表时，本守卫要能被看见）。 */
const CODE_SURFACE: Record<string, string> = Object.fromEntries(
  ['Calculator.tsx', '../lib/tcoCalculator.ts', './landing/compare.tsx'].map((rel) => [
    rel,
    readFileSync(join(import.meta.dirname, rel), 'utf8'),
  ]),
)

const loadLocale = (locale: 'zh' | 'en') =>
  JSON.parse(readFileSync(join(SRC, 'locales', `${locale}.json`), 'utf8')) as {
    calculator: { shDetail: Record<string, string> } & Record<string, unknown>
  }

/** 乘法语境：把设备成本（或任何数）乘/除这两个系数 = 那对派生区间回来了。 */
const DERIVES_A_SECOND_NUMBER = /[*×/]\s*(?:0\.83|1\.39)\b|\b(?:0\.83|1\.39)\s*[*×]/

describe('自建侧：取数机制整体退场', () => {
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

  it('挂牌点值 / 来源等级 / 基准月与汇率这些取数机制一律不在源码里', () => {
    for (const [file, text] of Object.entries(CODE_SURFACE)) {
      for (const retired of [
        'RENT_BASIS',
        'RENT_POINT_VALUE_PROVENANCE',
        'SELF_HOST_CARD_CLASSES',
        'SELF_HOST_CARD_COUNTS',
        'rentCnyPerCardMonth',
        'rentSource',
        'rentHint',
      ]) {
        expect(text, `${file} 里又出现了取数机制「${retired}」`).not.toContain(retired)
      }
    }
  })

  it('locale 里也没有取数机制的两个来源文案（读者侧不再有「点值 / 来源等级」这层）', () => {
    for (const locale of ['zh', 'en'] as const) {
      const calc = loadLocale(locale).calculator
      expect(calc, `${locale} 的 calculator 命名空间里还有取数机制`).not.toHaveProperty('rentSource')
      expect(calc, `${locale} 的 calculator 命名空间里还有取数机制`).not.toHaveProperty('rentHint')
    }
  })
})

describe('自建侧：读者只填一个数', () => {
  it('计算器页只有一个自建输入（没有卡型下拉、没有卡数下拉）', () => {
    const page = CODE_SURFACE['Calculator.tsx'] as string
    expect(page).toContain('id="calc-machine-cost"')
    for (const gone of ['calc-card-class', 'calc-cards', 'calc-rent']) {
      expect(page, `计算器页里还有第二个自建输入「${gone}」`).not.toContain(gone)
    }
  })

  it('默认留空：读者不填就没有自建侧（不许塞一个默认点值当「示例」）', () => {
    const page = CODE_SURFACE['Calculator.tsx'] as string
    // 输入框的初值是空串，不是任何金额
    expect(page).toMatch(/useState\(''\)/)
    // 空串 ⇒ null（还没填），不是 0
    expect(page).toContain("machineCostRaw.trim() === '' ? null")
  })

  it('两份 locale 的设备成本明细只报一个数，不插值任何区间上下沿', () => {
    for (const locale of ['zh', 'en'] as const) {
      const detail = loadLocale(locale).calculator.shDetail
      expect(detail, `${locale} 的明细里还有卡数 / 月租插值`).not.toHaveProperty('rent')
      expect(detail.machine, `${locale} 的设备成本明细里还有区间上下沿`).not.toMatch(/\{\{(lo|hi)\}\}/)
    }
  })
})
