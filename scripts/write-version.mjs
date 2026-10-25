// 写 dist/version.json —— 构建身份对外可见的一行事实。
//
// 事故形态（2026-10-25）：线上控制台比 API 落后 16 天，落地页还在卖已退役的能力
// （目录常驻已热、上传权重），而外部没有任何地方能看出「线上跑的是哪一次构建」——
// 只能去比对 index.html 里的 bundle 哈希。这个文件让部署滞后从外面一眼可见：
// GET /version.json → {"commit":"…","builtAt":"…"}。
//
// commit 取 SOURCE_COMMIT —— vite define（__BUILD_ID__）用的正是同一个值，所以这个
// 文件、控制台页脚与 client-event 上报的 buildId 讲的是同一次构建；没有这个环境变量
// 时回退到 git HEAD。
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
