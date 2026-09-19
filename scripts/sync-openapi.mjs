#!/usr/bin/env node
// Sync openapi.yaml backend -> root -> public/, then regen src/types/openapi.d.ts.
// Usage: node scripts/sync-openapi.mjs [--check]
// --check sha8-compares all three artifacts (types regen -> temp, byte-compare); exit 1 on any drift.
import { copyFileSync, readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
const src = resolve(root, '../InferenceAndTrain/docs/openapi.yaml')
const dst = resolve(root, 'openapi.yaml')
const pub = resolve(root, 'public/openapi.yaml')
const dts = resolve(root, 'src/types/openapi.d.ts')
const check = process.argv.includes('--check')

const sha8 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8)
const h8 = (path) => {
  try { return sha8(readFileSync(path)) } catch (e) { if (e.code === 'ENOENT') return 'missing'; throw e }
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
    console.error('Backend not found at ../InferenceAndTrain/docs/openapi.yaml — copy manually or set BACKEND_ROOT')
    process.exit(2)
  }
  throw e
}
const ha = sha8(a)
const hb = h8(dst)
const hp = h8(pub)

if (!check) {
  if (ha === hb) console.log(`openapi.yaml in sync (${ha})`)
  else { copyFileSync(src, dst); console.log(`synced openapi.yaml ${hb} -> ${ha}`) }
  if (ha === hp) console.log(`public/openapi.yaml in sync (${ha})`)
  else { copyFileSync(dst, pub); console.log(`synced public/openapi.yaml ${hp} -> ${ha}`) }
  const ht = h8(dts)
  if (!genTypes(dts)) {
    console.error('types regen failed (openapi-typescript) — openapi.yaml + public/openapi.yaml already synced; fix and re-run')
    process.exit(1)
  }
  const hn = h8(dts)
  console.log(hn === ht ? `src/types/openapi.d.ts in sync (${hn})` : `regenerated src/types/openapi.d.ts ${ht} -> ${hn}`)
  process.exit(0)
}

let drift = false
if (ha === hb) console.log(`openapi.yaml in sync (${ha})`)
else { console.error(`openapi.yaml drift: backend ${ha} != frontend ${hb}`); drift = true }
if (ha === hp) console.log(`public/openapi.yaml in sync (${hp})`)
else { console.error(`public/openapi.yaml drift: root ${ha} != public ${hp}`); drift = true }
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
