import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import zh from '@/locales/zh.json'
import en from '@/locales/en.json'
import operatorZh from '@/locales/operator.zh.json'
import operatorEn from '@/locales/operator.en.json'
import consoleUxZh from '@/locales/consoleUx.zh.json'
import consoleUxEn from '@/locales/consoleUx.en.json'

const SRC = join(import.meta.dirname, '..')

type Book = Record<string, unknown>

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sourceFiles(p))
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(p)
  }
  return out
}

const T_CALL = /\bt\(\s*(['"])([A-Za-z0-9_.\-:]+)\1(?=\s*[,)])/g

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

const PLURAL_SUFFIXES = ['_one', '_other']

function resolves(book: Book, operator: Book, ux: Book, key: string): boolean {
  let target = book
  let path = key
  if (key.startsWith('pricing:')) {
    target = operator
    path = key.slice('pricing:'.length)
  }
  const segments = path.split('.')
  if (segments.some((s) => s === '')) return false

  if (walk(target, segments).found) return true
  if (!key.startsWith('pricing:') && walk(ux, segments).found) return true

  const last = segments[segments.length - 1]
  const head = segments.slice(0, -1)
  for (const suffix of PLURAL_SUFFIXES) {
    if (walk(target, [...head, last + suffix]).found) return true
    if (!key.startsWith('pricing:') && walk(ux, [...head, last + suffix]).found) return true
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
      const ux = (locale === 'zh' ? consoleUxZh : consoleUxEn) as Book
      for (const key of keys) {
        if (!resolves(book, operator, ux, key)) missing.push(`${locale}:${key}`)
      }
    }
    expect(
      missing,
      `这些 t() 键在 locale 书里解析不到（zh/en parity 抓不到“两边同款错”）：\n${missing.join('\n')}`,
    ).toEqual([])
  })

  it('动态键不在射程内：模板字面量与拼接不被当成静态键', () => {
    const dynamic = readFileSync(join(SRC, 'lib', 'nav.ts'), 'utf8')
    expect(dynamic).toContain('nav.groups.${g}')
    expect(keys.some((k) => k.includes('${'))).toBe(false)
  })
})
