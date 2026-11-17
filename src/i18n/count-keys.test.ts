// 拿 count 去调 t() 的键，必须真的把那个数印到屏幕上（2026-10-21 /calculator
// 「你自己的卡数」事故）：那个下拉曾把 1 / 2 / 4 三个选项全印成「卡」—— 复数键
// （_one / _other）的译文里没有 {{count}}，i18next 只吐量词，数字在渲染前就丢了；
// 读者在三个一模一样的选项里挑自己有几张卡。
// 这份测试钉住整类事故：凡是拿 count 调 t() 的键，zh 与 en 都必须解析得到，
// 且 count=1 与 count=2 渲染出**不同的字**（渲染成同一串字 = 数字丢了）。
// 2026-10-24：那个下拉随自建侧的机器形态一起退役了（读者只填一个数），但事故的
// 形状没有退役 —— 下面那条断言守着退役，通用守卫继续管住仓里剩下的每一个 count 键。
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import i18n from './index'

const SRC = join(import.meta.dirname, '..')

/** src/ 下的产品代码（测试文件本身不算）。 */
function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sourceFiles(p))
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(p)
  }
  return out
}

/** 静态键的 count 调用 —— 键名里的 count 是插值变量，数字必须出现在渲染结果里。 */
const COUNT_CALL = /\btr?\(\s*(['"])([A-Za-z0-9_.]+)\1\s*,\s*\{[^}]*\bcount\b[^}]*\}/g

/** 拿 count 调 t() 的全部静态键（动态键不在这份守卫的射程内）。 */
function countKeys(): string[] {
  const keys = new Set<string>()
  for (const file of sourceFiles(SRC)) {
    for (const m of readFileSync(file, 'utf8').matchAll(COUNT_CALL)) {
      const key = m[2]
      if (key) keys.add(key)
    }
  }
  return [...keys].sort()
}

describe('拿 count 调 t() 的键', () => {
  it('扫得到这些键（守卫本身没扫空）', () => {
    expect(countKeys().length).toBeGreaterThan(10)
  })

  it('zh 与 en 都解析得到，且 count=1 与 count=2 渲染出不同的字', async () => {
    const keys = countKeys()
    for (const locale of ['zh', 'en'] as const) {
      await i18n.changeLanguage(locale)
      for (const key of keys) {
        const one = i18n.t(key, { count: 1 })
        const two = i18n.t(key, { count: 2 })
        expect(one, `${locale} 的 ${key} 没有译文`).not.toBe(key)
        expect(two, `${locale} 的 ${key} 没有译文`).not.toBe(key)
        expect(one, `${locale} 的 ${key} 把 count 丢了`).toContain('1')
        expect(two, `${locale} 的 ${key} 把 count 丢了`).toContain('2')
        expect(one, `${locale} 的 ${key}：count=1 与 count=2 渲染成同一串字`).not.toBe(two)
      }
    }
  })

  // 上面那条通用守卫只认得 `count` 这一个变量名。训练详情的额度标题印的是**两个**
  // 数（`{current, max}`，来自 wire 上的 `job.resume` 派生对），所以它落在通用守卫
  // 的射程之外 —— 事故形状却一模一样：译文丢了占位符，读者只看得到一句没有数的话。
  // 数字来自契约（ADR-0076：一句 UI 主张要有一根线上的持有者），占位符就得在。
  it('印两个数的恢复额度标题：zh 与 en 都必须把 current/max 印出来', () => {
    for (const locale of ['zh', 'en'] as const) {
      const doc = JSON.parse(readFileSync(join(SRC, 'locales', `${locale}.json`), 'utf8')) as {
        trainingDetail?: Record<string, string>
      }
      const copy = doc.trainingDetail?.resumeLimit
      expect(copy, `${locale} 的 trainingDetail.resumeLimit 不见了`).toBeTypeOf('string')
      expect(copy, `${locale} 的 resumeLimit 丢了 {{current}}`).toContain('{{current}}')
      expect(copy, `${locale} 的 resumeLimit 丢了 {{max}}`).toContain('{{max}}')
    }
  })

  it('/calculator 的卡数下拉已退役：那把量词与它的复数变体都不许回来', () => {
    for (const locale of ['zh', 'en'] as const) {
      const doc = JSON.parse(readFileSync(join(SRC, 'locales', `${locale}.json`), 'utf8')) as {
        calculator?: Record<string, unknown>
      }
      expect(doc.calculator, `${locale} 的 calculator 命名空间不见了`).toBeTypeOf('object')
      expect(doc.calculator, `${locale} 的卡数量词键回来了`).not.toHaveProperty('cardsUnit')
      expect(doc.calculator, `${locale} 的卡数量词键回来了`).not.toHaveProperty('cardsUnit_one')
      expect(doc.calculator, `${locale} 的卡数量词键回来了`).not.toHaveProperty('cardsUnit_other')
    }
  })
})
