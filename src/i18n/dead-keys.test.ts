import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(import.meta.dirname, '..')

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'locales') continue
      sourceFiles(p, out)
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push(p)
    }
  }
  return out
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

function flatten(
  node: unknown,
  prefix = '',
  leaves: Map<string, string> = new Map(),
  objects: Set<string> = new Set(),
): Map<string, string> {
  if (node && typeof node === 'object' && !Array.isArray(node)) {
    if (prefix) objects.add(prefix)
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      flatten(value, prefix ? `${prefix}.${key}` : key, leaves, objects)
    }
  } else if (prefix) {
    leaves.set(prefix, typeof node === 'string' ? node : '')
  }
  return leaves
}

function loadBook(locale: string) {
  const raw = JSON.parse(readFileSync(join(SRC, 'locales', `${locale}.json`), 'utf8')) as Record<
    string,
    unknown
  >
  const leaves = new Map<string, string>()
  const objects = new Set<string>()
  for (const [ns, value] of Object.entries(raw)) flatten(value, ns, leaves, objects)
  return { raw, leaves, objects }
}

const zh = loadBook('zh')
const en = loadBook('en')

const files = sourceFiles(SRC)
const corpus = files.map((f) => stripComments(readFileSync(f, 'utf8'))).join('\n')

const namespaceReads = new Set<string>()
for (const m of corpus.matchAll(/\bt\(\s*['"]([A-Za-z0-9_.]+)['"]/g)) {
  const path = m[1]!
  if (zh.objects.has(path)) namespaceReads.add(path)
}

const templatePrefixes: string[] = []
for (const m of corpus.matchAll(/`([a-z][A-Za-z0-9_.]*)\$\{/g)) {
  templatePrefixes.push(m[1]!)
}

function isWired(key: string, objects: Set<string>): boolean {
  if (corpus.includes(key)) return true
  const base = key.replace(/_(one|other)$/, '')
  if (base !== key && corpus.includes(base)) return true
  if (templatePrefixes.some((p) => key.startsWith(p))) return true
  const parts = key.split('.')
  for (let i = parts.length - 1; i > 0; i--) {
    const parent = parts.slice(0, i).join('.')
    if (objects.has(parent) && namespaceReads.has(parent)) return true
  }
  return false
}

function deadKeys(book: { leaves: Map<string, string>; objects: Set<string> }): string[] {
  return [...book.leaves.keys()].filter((key) => !isWired(key, book.objects)).sort()
}

describe('no dead locale keys', () => {
  it('every key in the zh book is wired to code', () => {
    const dead = deadKeys(zh)
    expect(dead, `这些 zh 键没有任何代码读取（i18next 会把键路径原样渲染到屏上）：\n${dead.join('\n')}`)
      .toEqual([])
  })

  it('every key in the en book is wired to code', () => {
    const dead = deadKeys(en)
    expect(dead, `这些 en 键没有任何代码读取：\n${dead.join('\n')}`).toEqual([])
  })

  it('the scan really reads both books and the sources (anti-idle)', () => {
    expect(zh.leaves.size).toBeGreaterThan(1000)
    expect(en.leaves.size).toBe(zh.leaves.size)
    expect(files.length).toBeGreaterThan(50)
    expect([...namespaceReads].sort()).toEqual(['legal.privacy', 'legal.terms'])
    expect(templatePrefixes.length).toBeGreaterThan(10)
  })
})
