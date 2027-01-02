import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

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

const files = sourceFiles(SRC)
const rel = (f: string) => relative(SRC, f).replace(/\\/g, '/')

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

const API_FETCH_OWNERS = new Set([
  'lib/api.ts',
  'lib/resources/acquisition.ts',
  'lib/resources/announcements.ts',
  'lib/resources/apiKeys.ts',
  'lib/resources/artifacts.ts',
  'lib/resources/audit.ts',
  'lib/resources/billing.ts',
  'lib/resources/contracts.ts',
  'lib/resources/datasets.ts',
  'lib/resources/dedicatedCatalog.ts',
  'lib/resources/dedicatedProfiles.ts',
  'lib/resources/deployments.ts',
  'lib/resources/evals.ts',
  'lib/resources/hubImport.ts',
  'lib/resources/invoices.ts',
  'lib/resources/members.ts',
  'lib/resources/models.ts',
  'lib/resources/notifications.ts',
  'lib/resources/observability.ts',
  'lib/resources/projects.ts',
  'lib/resources/reservedEndpoints.ts',
  'lib/resources/sizing.ts',
  'lib/resources/training.ts',
  'stores/auth.ts',
  'stores/org.ts',
  'components/HealthProbe.tsx',
])

const GATEWAY_FETCH_OWNERS = new Set([
  'lib/api.ts',
  'pages/playground/useInferenceRunner.ts',
])

function importsFrom(src: string, name: string): boolean {
  return new RegExp(`import\\s*\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from\\s*'@/lib/api'`).test(src)
}

describe('控制台的 wire 边界 — 形状只在资源层解一次', () => {
  it('只有资源层（+ 三个框架读）调 apiFetch — 页面不自己挖信封', () => {
    const offenders: string[] = []
    for (const f of files) {
      const src = readFileSync(f, 'utf8')
      if (!importsFrom(src, 'apiFetch')) continue
      const path = rel(f)
      if (!API_FETCH_OWNERS.has(path)) offenders.push(path)
    }
    expect(
      offenders,
      `这些文件直接 import 了 apiFetch —— 形状得回到 src/lib/resources/ 声明，` +
        `否则 wire 契约（src/types/wire-contract.ts）就盖不到它：\n${offenders.join('\n')}`,
    ).toEqual([])
  })

  it('网关 fetch 只归 Playground 的推理路径', () => {
    const offenders: string[] = []
    for (const f of files) {
      const src = readFileSync(f, 'utf8')
      if (!importsFrom(src, 'gatewayFetch')) continue
      const path = rel(f)
      if (!GATEWAY_FETCH_OWNERS.has(path)) offenders.push(path)
    }
    expect(offenders, `这些文件直接 import 了 gatewayFetch：\n${offenders.join('\n')}`).toEqual([])
  })

  it('没有手写的 ?orgId= —— 组织范围只走 apiFetch 的 orgId 选项或 path', () => {
    const offenders: string[] = []
    for (const f of files) {
      if (rel(f) === 'types/openapi.d.ts') continue
      const src = stripComments(readFileSync(f, 'utf8'))
      if (/\?orgId=/.test(src)) offenders.push(rel(f))
    }
    expect(offenders, `这些文件手写了 ?orgId=：\n${offenders.join('\n')}`).toEqual([])
  })

  it('query key 数组只由资源层工厂构造 —— 页面不要手写缓存键', () => {
    const offenders = files.filter((f) => /queryKey\s*:\s*\[/.test(stripComments(readFileSync(f, 'utf8'))))
    expect(
      offenders.map(rel),
      `这些文件手写了 queryKey 数组：\n${offenders.map(rel).join('\n')}\n` +
        '改用 src/lib/resources/* 导出的 *Keys 工厂，并交给 useOrgQuery 注入 orgId。',
    ).toEqual([])
  })

  it('浏览器存储键字面量只出现在 storageKeys 注册表', () => {
    const offenders = files.filter((f) => {
      if (rel(f) === 'lib/storageKeys.ts') return false
      return /(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(\s*['"`]togence[.:]/.test(
        stripComments(readFileSync(f, 'utf8')),
      )
    })
    expect(
      offenders.map(rel),
      `这些文件绕过了存储键注册表：\n${offenders.map(rel).join('\n')}\n` +
        '把键加入 src/lib/storageKeys.ts 的 SK，再引用 SK.<name>；不要复制字面量。',
    ).toEqual([])
  })

  it('扫描真的读到了源码（防空转）', () => {
    expect(files.length).toBeGreaterThan(100)
    const resourceOwners = [...API_FETCH_OWNERS].filter((p) => p.startsWith('lib/resources/'))
    expect(resourceOwners.length).toBeGreaterThan(15)
    for (const p of ['stores/auth.ts', 'stores/org.ts', 'components/HealthProbe.tsx']) {
      expect(files.map(rel)).toContain(p)
    }
    const probe = '// ?orgId=comment\nconst url = "/api/members?orgId=probe"\n'
    const stripped = stripComments(probe)
    expect(stripped).toContain('?orgId=probe')
    expect(stripped).not.toContain('?orgId=comment')
  })
})
