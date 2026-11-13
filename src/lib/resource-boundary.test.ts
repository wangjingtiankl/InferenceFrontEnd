// Locks the console's WIRE boundary — the two rules that stop a page from
// inventing its own wire shape.
//
// ① ONE dig layer. apiFetch peels the {success,data}/{data} envelope and
//     hands the caller the payload under it; the RESOURCE layer is what
//     declares that payload's shape (and digs its key). A page that calls
//     apiFetch directly re-declares the shape at the call site — the shape
//     stops living in one place, and the wire contract
//     (src/types/wire-contract.ts) stops covering it. The three reads
//     OUTSIDE the resource layer are the framework ones: the session probe,
//     the org list, and the /health /ready probes.
//
// ② NO hand-written ?orgId=. The org scope rides apiFetch's `orgId` option
//     (or the PATH, for the framework's /orgs/* routes — see
//     src/lib/resources/members.ts). A literal in a URL is a scope the
//     backend's org-guard cannot see, and a page that writes one fails
//     closed with a 403 that reads like a permissions bug.
//
// The scan is the same shape as src/i18n/dead-keys.test.ts: walk src/, skip
// the books and the test files, and prove the walk is not idle.
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

const SRC = join(import.meta.dirname, '..')

/** Every .ts/.tsx under src/, minus the books themselves and the test files
 *  (a rule about PRODUCT code is not about the suites that police it). */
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

/** Block + line comments removed — the rule is about CODE, not about prose.
 *  Several files EXPLAIN the ?orgId= rule in a comment, and the generated
 *  openapi.d.ts repeats it in the spec's parameter description; a rule that
 *  fired on those would be a rule nobody could keep. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

/** The files allowed to call the control-plane fetch. The resource layer is
 *  the dig layer; the other three are the framework reads (session, orgs,
 *  health probes) and carry no org-scoped product shape. */
const API_FETCH_OWNERS = new Set([
  'lib/api.ts', // the definition itself
  'lib/resources/acquisition.ts',
  'lib/resources/announcements.ts',
  'lib/resources/apiKeys.ts',
  'lib/resources/artifacts.ts',
  'lib/resources/audit.ts',
  'lib/resources/billing.ts',
  'lib/resources/contracts.ts',
  'lib/resources/datasets.ts',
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

/** The gateway fetch (Bearer sk-*) — the Playground's inference path only. */
const GATEWAY_FETCH_OWNERS = new Set([
  'lib/api.ts',
  'pages/playground/useInferenceRunner.ts',
])

/** `import { … apiFetch … } from '@/lib/api'` — the named import, whatever
 *  else the line carries. */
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
      // The generated contract repeats the rule in prose — skip it.
      if (rel(f) === 'types/openapi.d.ts') continue
      const src = stripComments(readFileSync(f, 'utf8'))
      // A literal query parameter. The org scope rides the apiFetch option
      // (query) or the path (/orgs/:orgId/...) — never a hand-written URL.
      if (/\?orgId=/.test(src)) offenders.push(rel(f))
    }
    expect(offenders, `这些文件手写了 ?orgId=：\n${offenders.join('\n')}`).toEqual([])
  })

  it('扫描真的读到了源码（防空转）', () => {
    expect(files.length).toBeGreaterThan(100)
    // The resource layer must be the bulk of the apiFetch owners — if the
    // scan stopped finding it, rule ① would pass vacuously.
    const resourceOwners = [...API_FETCH_OWNERS].filter((p) => p.startsWith('lib/resources/'))
    expect(resourceOwners.length).toBeGreaterThan(15)
    // And the exemptions must still exist: a lock that forbids what the
    // product needs is a lock that gets deleted.
    for (const p of ['stores/auth.ts', 'stores/org.ts', 'components/HealthProbe.tsx']) {
      expect(files.map(rel)).toContain(p)
    }
    // Rule ③ must be doing real work: several files EXPLAIN the ?orgId= rule
    // in prose, and the generated contract repeats it. If the raw corpus had
    // no mention at all, the rule would be scanning for a string that never
    // appears — and stripping comments would be untested.
    const rawMentions = files.filter((f) => /\?orgId=/.test(readFileSync(f, 'utf8'))).length
    expect(rawMentions).toBeGreaterThan(3)
  })
})
