// operator 书（`src/locales/operator.{zh,en}.json`）不能进公开面的静态导入图。
//
// 为什么这是一条真不变式：`src/locales/zh.json` 与 `en.json` 是**整本**静态 import 进
// bundle 的（`src/i18n/index.ts`），所以公开入口带着这两本里的每一个键与每一个键名。
// 能力表（我们自己的档位阶梯 + 卡时单位）若留在公开本里，就等于把能力表发给读者。
// 于是它搬进了 operator 书，而 operator 书只被**控制台**的 Billing 路由 chunk 导入。
//
// 「只在懒加载 chunk 里」这件事，静态断言是能验的：公开入口的**静态**导入闭包
// （`src/main.tsx` → …）里若出现 operator 书，就说明它被拉进了共享 chunk。
// 懒加载边（`import('…')`）是另一条边 —— Billing 是 `lazy()` 路由，它走的是那条。
//
// 这份守卫不跑构建产物断言（`pnpm build` 太慢，不该进 pre-push 门禁）；它走导入图，
// 便宜、确定，且恰好覆盖真正的风险：有人把 operator 书改成静态 import，或者
// 从落地页/公开入口引它。
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

const SRC = join(import.meta.dirname, '..')
const REPO = join(SRC, '..')
const ENTRY = join(SRC, 'main.tsx')

/** operator 书的仓库相对路径。 */
const OPERATOR_BOOKS = ['src/locales/operator.zh.json', 'src/locales/operator.en.json']

/** 静态边：`import … from '…'` / `export … from '…'` / 副作用 import。 */
const STATIC_FROM = /(?:^|[\s;])import\s[^;]*?\sfrom\s+['"]([^'"]+)['"]/g
const STATIC_BARE = /(?:^|[\s;])import\s+['"]([^'"]+)['"]/g
const EXPORT_FROM = /(?:^|[\s;])export\s[^;]*?\sfrom\s+['"]([^'"]+)['"]/g
/** 懒加载边：`import('…')`。 */
const DYNAMIC = /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g

/** 解析一个模块说明符 → 仓库内的文件（不解析裸包名，不跟 CSS）。 */
function resolveSpecifier(spec: string, fromFile: string): string | null {
  let base: string
  if (spec.startsWith('@/')) base = join(SRC, spec.slice(2))
  else if (spec.startsWith('.')) base = resolve(dirname(fromFile), spec)
  else return null
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.json`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
  ]
  for (const c of candidates) {
    if (existsSync(c) && statSync(c).isFile() && !c.endsWith('.css')) return c
  }
  return null
}

/** 一个文件的静态出边。 */
function staticEdges(file: string): string[] {
  const src = readFileSync(file, 'utf8')
  const out: string[] = []
  for (const re of [STATIC_FROM, STATIC_BARE, EXPORT_FROM]) {
    for (const m of src.matchAll(re)) {
      const to = resolveSpecifier(m[1]!, file)
      if (to) out.push(to)
    }
  }
  return out
}

/** 一个文件的懒加载出边。 */
function dynamicEdges(file: string): string[] {
  const src = readFileSync(file, 'utf8')
  const out: string[] = []
  for (const m of src.matchAll(DYNAMIC)) {
    const to = resolveSpecifier(m[1]!, file)
    if (to) out.push(to)
  }
  return out
}

/** 从入口出发的静态导入闭包。 */
function staticClosure(entry: string): Set<string> {
  const seen = new Set<string>()
  const stack = [entry]
  while (stack.length) {
    const file = stack.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    stack.push(...staticEdges(file))
  }
  return seen
}

/** 从入口出发的全部导入闭包（静态 + 懒加载）。 */
function allClosure(entry: string): Set<string> {
  const seen = new Set<string>()
  const stack = [entry]
  while (stack.length) {
    const file = stack.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    stack.push(...staticEdges(file), ...dynamicEdges(file))
  }
  return seen
}

/** 谁静态 import 了 operator 书。 */
function operatorImporters(): string[] {
  const out: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name)
      if (entry.isDirectory()) walk(p)
      else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
        for (const to of staticEdges(p)) {
          if (OPERATOR_BOOKS.includes(relative(REPO, to).replaceAll('\\', '/'))) out.push(p)
        }
      }
    }
  }
  walk(SRC)
  return [...new Set(out)].sort()
}

describe('operator 书的隔离', () => {
  it('公开入口的静态导入闭包里有 operator 书 —— 那它就进了共享 chunk', () => {
    const closure = staticClosure(ENTRY)
    const leaks = OPERATOR_BOOKS.filter((b) => closure.has(join(REPO, b)))
    expect(
      leaks,
      `这些 operator 书文件从 src/main.tsx 静态可达 —— 它们会被打进公开入口的共享 chunk：\n${leaks.join('\n')}`,
    ).toEqual([])
  })

  it('但 operator 书确实在产物里（守卫不是空转）', () => {
    const closure = allClosure(ENTRY)
    expect(OPERATOR_BOOKS.filter((b) => closure.has(join(REPO, b)))).toEqual(OPERATOR_BOOKS)
  })

  it('只有控制台路由静态引它 —— 落地页与公开面不得引', () => {
    const importers = operatorImporters()
    expect(importers.length, 'operator 书没有人静态引 —— 守卫会空转').toBeGreaterThan(0)
    for (const file of importers) {
      const rel = relative(SRC, file).replaceAll('\\', '/')
      expect(rel.startsWith('pages/'), `${rel} 引了 operator 书 —— 公开面不得带能力表`).toBe(true)
      expect(rel.startsWith('pages/landing/'), `${rel} 引了 operator 书 —— 落地页不得带能力表`).toBe(false)
      expect(rel, `${rel} 引了 operator 书 —— 公开入口不得带能力表`).not.toBe('i18n/index.ts')
      expect(rel, `${rel} 引了 operator 书 —— 公开入口不得带能力表`).not.toBe('main.tsx')
    }
  })
})
