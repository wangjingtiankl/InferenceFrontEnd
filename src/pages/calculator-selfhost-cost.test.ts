import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(import.meta.dirname, '..')
const SELF = 'calculator-selfhost-cost.test.ts'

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
    expect(page).toMatch(/useState\(''\)/)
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
