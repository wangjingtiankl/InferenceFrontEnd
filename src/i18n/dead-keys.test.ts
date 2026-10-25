// Guards against DEAD locale keys — a key defined in the book that no code
// reads. i18next hands back the key itself when a key is missing, so a dead
// key does not crash: it renders the raw key path on the screen. Nothing else
// in the repo can see that, so without this suite a retired screen's copy
// (and its key name — the whole book ships statically) stays in the bundle
// forever.
//
// A key counts as WIRED when the code reads it:
//   ① its full path appears literally in a source file (JSX props like
//      `titleKey="models.title"`, lookup tables, fallbacks);
//   ② its i18next plural BASE appears (a key called `audit.count` ships as
//      `audit.count_one` / `audit.count_other`);
//   ③ a dynamic template's literal prefix covers it (`t(\`calculator.tier.${t}\`)`);
//   ④ the code reads its PARENT as a whole object (`t('legal.privacy', {
//      returnObjects: true })` reads every leaf under legal.privacy).
//
// Comments are stripped before the corpus is built: a key named in a comment
// is not a wired key.
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const SRC = join(import.meta.dirname, '..')

/** Every .ts/.tsx under src/, minus the books themselves, the generated types
 *  and the test files (a key only a test reads is not wired product copy). */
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

/** Block + line comments removed — what remains is what the code really reads. */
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

/** ④ A parent read as a whole object covers every leaf under it. */
const namespaceReads = new Set<string>()
for (const m of corpus.matchAll(/\bt\(\s*['"]([A-Za-z0-9_.]+)['"]/g)) {
  const path = m[1]!
  if (zh.objects.has(path)) namespaceReads.add(path)
}

/** ③ A dynamic template's literal prefix covers every key under it. */
const templatePrefixes: string[] = []
for (const m of corpus.matchAll(/`([a-z][A-Za-z0-9_.]*)\$\{/g)) {
  templatePrefixes.push(m[1]!)
}

function isWired(key: string, objects: Set<string>): boolean {
  // ① the key's own path
  if (corpus.includes(key)) return true
  // ② the plural base
  const base = key.replace(/_(one|other)$/, '')
  if (base !== key && corpus.includes(base)) return true
  // ③ a dynamic template's prefix
  if (templatePrefixes.some((p) => key.startsWith(p))) return true
  // ④ the parent read as a whole object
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
    // The two whole-object reads must be detected, or rule ④ is dead code.
    expect([...namespaceReads].sort()).toEqual(['legal.privacy', 'legal.terms'])
    // And the dynamic-template rule must have found something, or rule ③ is
    // dead code.
    expect(templatePrefixes.length).toBeGreaterThan(10)
  })
})
