// 算账面纪律守卫（frontend-contract.md §18）：/calculator 与落地页算账钩子都是未登录
// 可访问的获客面，控制面的价格端点（POST /deployments/reserved/quote）
// 挂 requireUser，根本调不到 —— 所以发布价只能由后端生成成静态产物
// （@/lib/publicRateCard.generated，真源见后端 `scripts/public-rate-card.ts`）。
// 唯一允许的控制面调用是会话探测（AuthGate 对公开路径不 refresh，页面自己验一次以决定
// 注册/控制台 CTA —— 与 Landing.tsx 同款），它不参与任何数字。这里拦的是 bare fetch
// 拦不住的：有人把业务取数引进公开页（编译与 lint 都过，只有真人未登录访问时才 401），
// 以及在钩子里重落一遍公式。
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PUBLIC_PATHS } from '@/lib/publicLocale'

const source = (rel: string) => readFileSync(join(import.meta.dirname, rel), 'utf8')

/** 页面 + 它依赖的两层纯计算 + 价格真源 + 落地页钩子：整个算账面里都不该出现业务取数。
 *  2026-10-18：钩子从块 04 迁到块 03（与「对照」同块，07 §8），落位文件由
 *  `landing/pricing.tsx` 改为 `landing/compare.tsx`。
 *  2026-10-21：价格真源由手写镜像 `@/lib/reservedPackages` 换成后端生成的
 *  `@/lib/publicRateCard`（公开面不再发布档位 / 卡数 / 卡型）。 */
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
    // 钩子的倍数必须来自 monthlyComparison（与计算器页同一函数、同一口径）
    expect(compare).toContain('monthlyComparison')
    // 绕过派生面直接取假设或自建合计，就是在屏幕上落出第二份公式
    for (const banned of ['CALC_ASSUMPTIONS', 'estimateSelfHostCost', 'publicPriceCents', 'publicTierPrices']) {
      expect(compare, `compare.tsx 自己重落了 ${banned}`).not.toContain(banned)
    }
  })

  it('计算器页与钩子共用同一个取整口径', () => {
    // 两处各自 strip `.00` 会漂移出两个「同一个数」；口径只在 formatCnyWhole 落一次
    expect(source('Calculator.tsx')).toContain('formatCnyWhole')
    expect(source('./landing/compare.tsx')).toContain('formatCnyWhole')
  })

  it('每个落地页入口都带返回标记与点击交接，计算器页据此走真回退并计数', () => {
    // 漏返回标记不会报错，只会让 /calculator 的「返回落地页」静默退化成回到页首；
    // 漏 onClick 更隐蔽：真回退了但没记偏移（回来还在 942 那种被骨架屏夹住的位置），
    // 顺带丢掉那条漏斗计数 —— 落地页→计算器是客户端导航，日志里根本没有这一步。
    // 2026-10-18：只剩块 03 算账盒一个入口；用例目录那条（calculator_click_uses）
    // 退成一行 mono 核法路径，不再是可点入口。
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
    // 消费端：只在真回退（POP）时跳，PUSH 到 '/' 只清记录 —— 否则陈旧的偏移会劫持页脚那种「回落地页」。
    const landing = source('Landing.tsx')
    expect(landing).toContain('consumeLandingScroll()')
    expect(landing).toContain("navigationType !== 'POP'")
  })
})
