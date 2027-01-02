import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import i18n from './index'

const SRC = join(import.meta.dirname, '..')

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sourceFiles(p))
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(p)
  }
  return out
}

const COUNT_CALL = /\btr?\(\s*(['"])([A-Za-z0-9_.]+)\1\s*,\s*\{[^}]*\bcount\b[^}]*\}/g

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

  it('恢复确认说明：zh 与 en 都必须把 current/max 印出来', () => {
    for (const locale of ['zh', 'en'] as const) {
      const doc = JSON.parse(readFileSync(join(SRC, 'locales', `${locale}.json`), 'utf8')) as {
        trainingDetail?: Record<string, string>
      }
      const copy = doc.trainingDetail?.resumeConfirmDesc
      expect(copy, `${locale} 的 trainingDetail.resumeConfirmDesc 不见了`).toBeTypeOf('string')
      expect(copy, `${locale} 的 resumeConfirmDesc 丢了 {{current}}`).toContain('{{current}}')
      expect(copy, `${locale} 的 resumeConfirmDesc 丢了 {{max}}`).toContain('{{max}}')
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
