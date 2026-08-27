#!/usr/bin/env node
// Sync openapi.yaml from backend source of truth.
// Usage: node scripts/sync-openapi.mjs [--check]
// --check exits 1 if local copy is stale (for CI).
import { copyFileSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
const src = resolve(root, '../InferenceAndTrain/docs/openapi.yaml')
const dst = resolve(root, 'openapi.yaml')
const check = process.argv.includes('--check')

try {
  const a = readFileSync(src)
  const b = readFileSync(dst)
  const ha = crypto.createHash('sha256').update(a).digest('hex').slice(0,8)
  const hb = crypto.createHash('sha256').update(b).digest('hex').slice(0,8)
  if (ha === hb) {
    console.log(`openapi.yaml in sync (${ha})`)
    process.exit(0)
  }
  if (check) {
    console.error(`openapi.yaml drift: backend ${ha} != frontend ${hb}. Run node scripts/sync-openapi.mjs`)
    process.exit(1)
  }
  copyFileSync(src, dst)
  console.log(`synced openapi.yaml ${hb} -> ${ha}`)
} catch (e) {
  if (e.code === 'ENOENT' && e.path?.includes('InferenceAndTrain')) {
    console.error('Backend not found at ../InferenceAndTrain/docs/openapi.yaml — copy manually or set BACKEND_ROOT')
    process.exit(2)
  }
  throw e
}
