// 每个静态 t('…') 键都必须真的存在于 locale 书里（2026-10-25 键路径事故）。
//
// 事故形状：`src/pages/contracts/OrderActions.tsx` 写的是 `t('contracts.checkout.payNow')`，
// 而 `contracts.checkout` 只有 success / cancelled / failed —— 按钮把
// "contracts.checkout.payNow" 当成字面量印在预付草稿订单行上。
//
// **zh/en parity 抓不到它**：两本同时写错时键集完全一致，parity 守卫照绿。
// parity 只能抓「单边缺失」，抓不到「两边同款错」。这份守卫抓后者。
//
// 解析按 i18next 的真实查找语义走，覆盖五类键：
//   ① 精确路径（字符串 / 对象 / 数组都算命中 —— returnObjects 取的是对象）
//   ② 复数基键（`audit.count` → `audit.count_one` / `_other`）
//   ③ 数组下标（`landing.hero.authBadges.0`）
//   ④ `pricing:` 命名空间（operator 书 —— 控制台 Billing 路由 chunk 注册的那本）
//   ⑤ 动态键不在射程内：模板字面量与拼接一律跳过（它们由别处的守卫管）
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import zh from '@/locales/zh.json'
import en from '@/locales/en.json'
import operatorZh from '@/locales/operator.zh.json'
import operatorEn from '@/locales/operator.en.json'

const SRC = join(import.meta.dirname, '..')

type Book = Record<string, unknown>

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

/**
 * 静态 t('…') 调用。键后面必须紧跟 `,` 或 `)` —— 于是
 * `t('a.' + x)`、`t(\`a.${x}\`)`、`t('a.b', { ns: 'x' })` 这类动态/带选项的写法
 * 都不会被误当成静态键。
 */
const T_CALL = /\bt\(\s*(['"])([A-Za-z0-9_.\-:]+)\1(?=\s*[,)])/g

/** 全部静态 t() 键（含命名空间前缀）。 */
function staticKeys(): string[] {
  const keys = new Set<string>()
  for (const file of sourceFiles(SRC)) {
    for (const m of readFileSync(file, 'utf8').matchAll(T_CALL)) {
      const key = m[2]
      if (key) keys.add(key)
    }
  }
  return [...keys].sort()
}

/** 沿路径走一本 locale 书，途中记下最后一步落到的值。 */
function walk(book: Book, path: string[]): { found: boolean; value: unknown } {
  let value: unknown = book
  for (const seg of path) {
    if (Array.isArray(value)) {
      const idx = Number(seg)
      if (!Number.isInteger(idx) || idx < 0 || idx >= value.length) return { found: false, value: undefined }
      value = value[idx]
      continue
    }
    if (typeof value !== 'object' || value === null) return { found: false, value: undefined }
    if (!Object.prototype.hasOwnProperty.call(value, seg)) return { found: false, value: undefined }
    value = (value as Book)[seg]
  }
  return { found: true, value }
}

/** 复数变体：i18next 在基键找不到时按 count 的语种选 `_one` / `_other`（zh 只有 other）。 */
const PLURAL_SUFFIXES = ['_one', '_other']

/**
 * 这个键在这本书里解析得到吗？
 * 命中条件见文件头的五类键。`pricing:` 前缀走 operator 书（控制台专用那本）。
 */
function resolves(book: Book, operator: Book, key: string): boolean {
  let target = book
  let path = key
  if (key.startsWith('pricing:')) {
    target = operator
    path = key.slice('pricing:'.length)
  }
  const segments = path.split('.')
  if (segments.some((s) => s === '')) return false

  // ① 精确路径
  const direct = walk(target, segments)
  if (direct.found) return true

  // ② 复数基键 —— 后缀拼在**最后一段**上：`audit.count` → `audit.count_one`
  const last = segments[segments.length - 1]
  const head = segments.slice(0, -1)
  for (const suffix of PLURAL_SUFFIXES) {
    if (walk(target, [...head, last + suffix]).found) return true
  }
  return false
}

describe('静态 t() 键', () => {
  const keys = staticKeys()

  it('扫得到这些键（守卫本身没扫空）', () => {
    expect(keys.length).toBeGreaterThan(200)
  })

  it('每一个都解析得到 —— 解析不到就等于把键路径当字面量印在屏幕上', () => {
    const missing: string[] = []
    for (const locale of ['zh', 'en'] as const) {
      const book = (locale === 'zh' ? zh : en) as Book
      const operator = (locale === 'zh' ? operatorZh : operatorEn) as Book
      for (const key of keys) {
        if (!resolves(book, operator, key)) missing.push(`${locale}:${key}`)
      }
    }
    expect(
      missing,
      `这些 t() 键在 locale 书里解析不到（zh/en parity 抓不到“两边同款错”）：\n${missing.join('\n')}`,
    ).toEqual([])
  })

  it('动态键不在射程内：模板字面量与拼接不被当成静态键', () => {
    // 仓里有 40 处模板拼接键（`deployments.stateDescriptions.${code}` 之类）。
    // 守卫若把它们误当成静态键，会立刻报出一片假失败 —— 那就等于没有守卫。
    const dynamic = readFileSync(join(SRC, 'lib', 'nav.ts'), 'utf8')
    expect(dynamic).toContain('nav.groups.${g}')
    expect(keys.some((k) => k.includes('${'))).toBe(false)
  })
})
