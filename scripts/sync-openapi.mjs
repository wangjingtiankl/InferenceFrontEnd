#!/usr/bin/env node
// Sync openapi.yaml backend -> root -> public/, then regen src/types/openapi.d.ts.
// Usage: node scripts/sync-openapi.mjs [--check]
// root openapi.yaml = verbatim full backend contract (source of truth for types).
// public/openapi.{yaml,json} = FILTERED public spec: /api/v1/* + /health + /ready,
//   bearerAuth only, components pruned to what kept paths transitively $ref.
// --check sha8-compares all artifacts (public pair: regen filtered in-memory; types regen -> temp); exit 1 on drift.
// Backend checkout: ../InferenceAndTrain by default, or set BACKEND_ROOT=<path>.
import { copyFileSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import { parse, stringify } from 'yaml'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
// The backend checkout: ../InferenceAndTrain by default, overridable with BACKEND_ROOT.
const backendRoot = process.env.BACKEND_ROOT ? resolve(process.env.BACKEND_ROOT) : resolve(root, '../InferenceAndTrain')
const src = resolve(backendRoot, 'docs/openapi.yaml')
const dst = resolve(root, 'openapi.yaml')
const pub = resolve(root, 'public/openapi.yaml')
const pubJson = resolve(root, 'public/openapi.json')
const dts = resolve(root, 'src/types/openapi.d.ts')
const check = process.argv.includes('--check')

const sha8 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8)
const h8 = (path) => {
  try { return sha8(readFileSync(path)) } catch (e) { if (e.code === 'ENOENT') return 'missing'; throw e }
}

const PUBLIC_PATHS = new Set(['/health', '/ready'])
const METHODS = new Set(['get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace'])
const PUBLIC_INFO = {
  title: 'Togence Inference API',
  description:
    'Public inference API. Authenticate with `Authorization: Bearer sk-*`; issue keys in the Togence console (API Keys page).',
}

// collect '#/components/<sec>/<name>' refs found anywhere under node into out (Set of 'sec/name')
const collectRefs = (node, out) => {
  if (!node || typeof node !== 'object') return
  if (typeof node.$ref === 'string') {
    const m = /^#\/components\/([^/]+)\/(.+)$/.exec(node.$ref)
    if (m) out.add(`${m[1]}/${m[2]}`)
  }
  for (const v of Object.values(node)) collectRefs(v, out)
}

// full contract -> filtered public spec (key order follows source; paths keep source order)
const filterPublic = (doc) => {
  const paths = {}
  const usedTags = new Set()
  for (const [p, item] of Object.entries(doc.paths ?? {})) {
    if (!p.startsWith('/api/v1/') && !PUBLIC_PATHS.has(p)) continue
    const security = p === '/health' || p === '/ready' ? [] : [{ bearerAuth: [] }]
    const kept = {}
    for (const [k, v] of Object.entries(item)) {
      if (METHODS.has(k)) {
        kept[k] = { ...v, security }
        for (const t of v.tags ?? []) usedTags.add(t)
      } else kept[k] = v
    }
    paths[p] = kept
  }
  // transitive component reachability from kept paths
  const needed = new Set()
  collectRefs(paths, needed)
  const stack = [...needed]
  while (stack.length) {
    const key = stack.pop()
    const i = key.indexOf('/')
    const def = doc.components?.[key.slice(0, i)]?.[key.slice(i + 1)]
    if (!def) continue
    const nested = new Set()
    collectRefs(def, nested)
    for (const r of nested) if (!needed.has(r)) { needed.add(r); stack.push(r) }
  }
  const components = {}
  for (const [sec, entries] of Object.entries(doc.components ?? {})) {
    if (sec === 'securitySchemes') continue // replaced below by bearerAuth-only
    const kept = {}
    for (const [name, def] of Object.entries(entries)) if (needed.has(`${sec}/${name}`)) kept[name] = def
    if (Object.keys(kept).length) components[sec] = kept
  }
  // source declares schemes top-level; the public spec emits them spec-correct under components
  const schemes = doc.components?.securitySchemes ?? doc.securitySchemes ?? {}
  if (schemes.bearerAuth) components.securitySchemes = { bearerAuth: schemes.bearerAuth }
  const tags = (doc.tags ?? []).filter((t) => usedTags.has(t?.name))
  return {
    openapi: doc.openapi,
    info: { title: PUBLIC_INFO.title, version: doc.info.version, description: PUBLIC_INFO.description },
    servers: doc.servers,
    security: [{ bearerAuth: [] }],
    ...(tags.length ? { tags } : {}),
    components,
    paths,
  }
}

// regen types from root openapi.yaml into `out`; true on success
const genTypes = (out) => {
  const r = process.platform === 'win32'
    ? spawnSync(`npx openapi-typescript openapi.yaml -o "${out}"`, { shell: true, cwd: root, stdio: ['ignore', 'inherit', 'inherit'] })
    : spawnSync('npx', ['openapi-typescript', 'openapi.yaml', '-o', out], { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] })
  return !r.error && r.status === 0
}

let a
try {
  a = readFileSync(src)
} catch (e) {
  if (e.code === 'ENOENT') {
    console.error(`Backend not found at ${src} — copy manually or set BACKEND_ROOT to the backend checkout`)
    process.exit(2)
  }
  throw e
}
const ha = sha8(a)
const hb = h8(dst)
const filtered = filterPublic(parse(a.toString('utf8')))
const pubYaml = stringify(filtered)
const pubJsonStr = JSON.stringify(filtered, null, 2) + '\n'
const hy = sha8(pubYaml)
const hj = sha8(pubJsonStr)
const hp = h8(pub)
const hpj = h8(pubJson)

if (!check) {
  if (ha === hb) console.log(`openapi.yaml in sync (${ha})`)
  else { copyFileSync(src, dst); console.log(`synced openapi.yaml ${hb} -> ${ha}`) }
  if (hy === hp) console.log(`public/openapi.yaml in sync (${hy})`)
  else { writeFileSync(pub, pubYaml); console.log(`generated public/openapi.yaml (filtered) ${hp} -> ${hy}`) }
  if (hj === hpj) console.log(`public/openapi.json in sync (${hj})`)
  else { writeFileSync(pubJson, pubJsonStr); console.log(`generated public/openapi.json (filtered) ${hpj} -> ${hj}`) }
  const ht = h8(dts)
  if (!genTypes(dts)) {
    console.error('types regen failed (openapi-typescript) — openapi.yaml + public/openapi.* already synced; fix and re-run')
    process.exit(1)
  }
  const hn = h8(dts)
  console.log(hn === ht ? `src/types/openapi.d.ts in sync (${hn})` : `regenerated src/types/openapi.d.ts ${ht} -> ${hn}`)
  process.exit(0)
}

let drift = false
if (ha === hb) console.log(`openapi.yaml in sync (${ha})`)
else { console.error(`openapi.yaml drift: backend ${ha} != frontend ${hb}`); drift = true }
if (hy === hp) console.log(`public/openapi.yaml in sync (${hp})`)
else { console.error(`public/openapi.yaml drift: filtered regen ${hy} != on-disk ${hp}`); drift = true }
if (hj === hpj) console.log(`public/openapi.json in sync (${hpj})`)
else { console.error(`public/openapi.json drift: filtered regen ${hj} != on-disk ${hpj}`); drift = true }
const tmp = mkdtempSync(join(tmpdir(), 'openapi-types-'))
try {
  const t = join(tmp, 'openapi.d.ts')
  if (genTypes(t)) {
    const ht = sha8(readFileSync(t))
    const hl = h8(dts)
    if (ht === hl) console.log(`src/types/openapi.d.ts in sync (${ht})`)
    else { console.error(`src/types/openapi.d.ts drift: regen ${ht} != local ${hl}`); drift = true }
  } else {
    console.error('warn: openapi-typescript failed — skipped types drift check')
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
if (drift) {
  console.error('run node scripts/sync-openapi.mjs')
  process.exit(1)
}
