// 拿 count 去调 t() 的键，必须真的把那个数印到屏幕上（2026-10-21 /calculator
// 「你自己的卡数」事故）：那个下拉曾把 1 / 2 / 4 三个选项全印成「卡」—— 复数键
// （_one / _other）的译文里没有 {{count}}，i18next 只吐量词，数字在渲染前就丢了；
// 读者在三个一模一样的选项里挑自己有几张卡。
// 这份测试钉住整类事故：凡是拿 count 调 t() 的键，zh 与 en 都必须解析得到，
// 且 count=1 与 count=2 渲染出**不同的字**（渲染成同一串字 = 数字丢了）。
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

  it('/calculator 的卡数下拉：1 / 2 / 4 各是一个可辨的选项', async () => {
    await i18n.changeLanguage('zh')
    const zh = [1, 2, 4].map((c) => i18n.t('calculator.cardsUnit', { count: c }))
    await i18n.changeLanguage('en')
    const en = [1, 2, 4].map((c) => i18n.t('calculator.cardsUnit', { count: c }))
    for (const labels of [zh, en]) {
      expect(new Set(labels).size, '三个选项渲染成了同一串字').toBe(3)
      ;[1, 2, 4].forEach((count, i) => expect(labels[i], `第 ${count} 个选项没印出这个数`).toContain(String(count)))
    }
  })
})
