









import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const DIST = join(ROOT, 'dist')

if (!existsSync(DIST)) {
  console.error('[write-version] dist/ 不存在 —— 先跑 vite build')
  process.exit(1)
}

function gitSha() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()
  } catch {
    return null
  }
}

const payload = {
  commit: process.env.SOURCE_COMMIT || gitSha() || 'dev',
  builtAt: new Date().toISOString(),
}

writeFileSync(join(DIST, 'version.json'), `${JSON.stringify(payload, null, 2)}\n`)
console.log(`[write-version] dist/version.json → ${payload.commit}`)
