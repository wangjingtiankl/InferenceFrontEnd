import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PUBLIC_PATHS } from '@/lib/publicLocale'

const source = (rel: string) => readFileSync(join(import.meta.dirname, rel), 'utf8')

const CALCULATOR_SURFACE = [
  'Calculator.tsx',
  '../lib/tcoCalculator.ts',
  '../lib/publicRateCard.ts',
  '../lib/publicRateCard.generated.ts',
  './landing/compare.tsx',
]

describe('算账公开面的取数纪律', () => {
  it('页面、计算层与价格镜像都不引用控制面传输', () => {
    const text = CALCULATOR_SURFACE.map(source).join('\n')
    for (const banned of ['apiFetch', 'gatewayFetch', '@/lib/api', '@/lib/transport', 'XMLHttpRequest', 'useOrgQuery', 'useOrgMutation']) {
      expect(text, `算账面里出现了 ${banned}`).not.toContain(banned)
    }
  })

  it('/calculator 走公开路由，zh 与 en 两个入口都在（不带 org 参数）', () => {
    expect(PUBLIC_PATHS).toContain('/calculator')
    const app = source('../App.tsx')
    expect(app).toContain('<Route path="/calculator"')
    expect(app).toContain('<Route path="/en/calculator"')
  })

  it('落地页钩子只派生、不重落公式', () => {
    const compare = source('./landing/compare.tsx')
    expect(compare).toContain('monthlyComparison')
    for (const banned of ['CALC_ASSUMPTIONS', 'estimateSelfHostCost', 'publicPriceCents', 'publicTierPrices']) {
      expect(compare, `compare.tsx 自己重落了 ${banned}`).not.toContain(banned)
    }
  })

  it('计算器页与钩子共用同一个取整口径', () => {
    expect(source('Calculator.tsx')).toContain('formatCnyWhole')
    expect(source('./landing/compare.tsx')).toContain('formatCnyWhole')
  })

  it('每个落地页入口都带返回标记与点击交接，计算器页据此走真回退并计数', () => {
    const entriesByFile: Array<[string, string]> = [
      ['./landing/compare.tsx', 'calculator_click_pricing'],
    ]
    for (const [f, step] of entriesByFile) {
      const src = source(f)
      const entries = (src.match(/to="\/calculator"/g) ?? []).length
      expect(entries, `${f} 里已经没有指向 /calculator 的入口`).toBeGreaterThan(0)
      expect((src.match(/state=\{CALC_ENTRY_STATE\}/g) ?? []).length, `${f} 有入口没带返回标记`).toBe(entries)
      const wired = new RegExp(`onClick=\\{onCalcEntryClick\\('${step}'\\)\\}`, 'g')
      expect((src.match(wired) ?? []).length, `${f} 有入口没走 onCalcEntryClick('${step}')`).toBe(entries)
    }
    expect(source('Calculator.tsx')).toContain('navigate(-1)')
    expect(source('Calculator.tsx')).toContain("reportFunnelStep('calculator_view')")
    const landing = source('Landing.tsx')
    expect(landing).toContain('consumeLandingScroll()')
    expect(landing).toContain("navigationType !== 'POP'")
  })
})
