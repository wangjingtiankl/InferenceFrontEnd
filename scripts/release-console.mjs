// 发布控制台到 prod 机 —— #70 之后补上的那条切流路径。
//
// 事故形态（2026-10-25）：prod 跑的是 16 天前的控制台构建，落地页还在卖已退役的能力，
// 而外面没有任何地方能看出「线上是哪一次构建」。那次是手工切的：上传 dist、叠一层镜像、
// 打回滚 tag、换 tag、重启 caddy。手工切流没有第二次，闸门（pnpm verify）也不会
// 因为「要上线了」而跑一次 —— 于是漂移复发。
//
// 这个脚本把那次手工流程固化成一条命令：闸门 → 构建 → 查身份 → 上传 → 叠镜像 →
// 打回滚 tag → 换 tag → 重启 caddy → 线上核验。**默认只打印命令（dry run）**，加
// `--apply` 才真的动 prod。
//
// 它只重建 caddy 容器（`docker compose up -d --no-deps caddy` —— 不带起依赖，
// 后端容器不被顺手重建）；不改后端的镜像与配置、不改远端 .env、不改 Caddyfile
// —— 换 console 产物不该顺手改别的。
//
// 用法：
//   node scripts/release-console.mjs                          # dry run：把每条命令打出来
//   node scripts/release-console.mjs --apply                   # 真切
//   node scripts/release-console.mjs --apply --host root@1.2.3.4 --url https://togence.com
//   node scripts/release-console.mjs --apply --flag VITE_REGISTRATION_CLOSED=false
//
// 回滚（脚本在切换失败时也会把这行打出来）：
//   ssh <host> 'docker tag prod-caddy:rollback-<ts> prod-caddy:latest && cd <prod-dir> && docker compose up -d caddy'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')

// prod 控制台的构建开关就是这份清单 —— 想改线上控制台的样子，改这里并提交，
// 别在命令行上临时敲（敲完就没人记得了，漂移就是这么来的）。
const PROD_BUILD_FLAGS = {
  VITE_MOCK: 'false',
  VITE_AUTH_CLOSED: 'false',
  VITE_REGISTRATION_CLOSED: 'true',
}

function parseArgs(argv) {
  const opts = {
    host: 'root@47.108.116.47',
    prodDir: '/root/prod',
    url: 'https://togence.com',
    commit: null,
    apply: false,
    verify: true,
    build: true,
    flags: {},
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    const next = () => argv[++i]
    if (a === '--apply') opts.apply = true
    else if (a === '--skip-verify') opts.verify = false
    else if (a === '--skip-build') opts.build = false
    else if (a === '--host') opts.host = next()
    else if (a === '--prod-dir') opts.prodDir = next()
    else if (a === '--url') opts.url = next()
    else if (a === '--commit') opts.commit = next()
    else if (a === '--flag') {
      const kv = next()
      const eq = kv.indexOf('=')
      if (eq < 1) throw new Error(`--flag 需要 KEY=VALUE，收到 "${kv}"`)
      opts.flags[kv.slice(0, eq)] = kv.slice(eq + 1)
    } else if (a === '--help' || a === '-h') {
      console.log('用法：node scripts/release-console.mjs [--apply] [--host H] [--prod-dir D] [--url U] [--commit SHA] [--flag K=V] [--skip-verify] [--skip-build]')
      process.exit(0)
    } else throw new Error(`不认识的参数：${a}`)
  }
  return opts
}

const opts = parseArgs(process.argv.slice(2))
const APPLY = opts.apply

function sh(cmd, args, { env, shell } = {}) {
  const line = `${cmd} ${args.map((a) => (/[\s"']/.test(a) ? JSON.stringify(a) : a)).join(' ')}`
  if (!APPLY) {
    console.log(`[dry-run] ${line}`)
    return { status: 0, stdout: '', stderr: '' }
  }
  console.log(`[run] ${line}`)
  // Windows 上 `pnpm` 是 .cmd —— 不带 shell 直接 spawn 会 ENOENT（Node 的 .cmd 保护）。
  // ssh / scp / curl 是真的 .exe，永远不带 shell（远端命令里的引号必须原样过去）。
  const useShell = shell ?? false
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    env: env ? { ...process.env, ...env } : process.env,
    encoding: 'utf8',
    shell: useShell,
  })
  if (r.stdout) process.stdout.write(r.stdout)
  if (r.stderr) process.stderr.write(r.stderr)
  return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
}

function must(cmd, args, opts2 = {}) {
  const r = sh(cmd, args, opts2)
  if (r.status !== 0) {
    console.error(`[release-console] 失败：${cmd} ${args.join(' ')}`)
    process.exit(r.status || 1)
  }
  return r
}

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
}

const sha = (opts.commit || git(['rev-parse', '--short', 'HEAD'])).trim()
const head = git(['rev-parse', '--short', 'HEAD'])
const dist = join(ROOT, 'dist')
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+$/, '')
const remoteDir = `${opts.prodDir}/deploy/console-${sha}`
const rollbackTag = `prod-caddy:rollback-${stamp}`
const rollback = `ssh ${opts.host} 'docker tag ${rollbackTag} prod-caddy:latest && cd ${opts.prodDir} && docker compose up -d --no-deps caddy'`

console.log(`[release-console] ${APPLY ? '真切' : 'dry run'}：commit=${sha} host=${opts.host} url=${opts.url}`)

// 1. 工作树干净 + 要发的就是 HEAD —— 发一份「不是 HEAD 的构建」是最难查的一类事故。
const dirty = git(['status', '--porcelain'])
if (dirty) {
  console.error('[release-console] 工作树不干净，先提交或 stash：')
  console.error(dirty)
  process.exit(1)
}
if (opts.commit && opts.commit !== head) {
  console.error(`[release-console] --commit ${opts.commit} 不是 HEAD（${head}）—— 构建必须来自要发的那棵树`)
  process.exit(1)
}

// 2. 闸门。verify 不在闸门里（它是 pre-push 的），所以发布前必须自己再跑一次。
const PNPM_SHELL = process.platform === 'win32'
if (opts.verify) {
  console.log('[release-console] 跑闸门 pnpm verify …')
  must('pnpm', ['verify'], { shell: PNPM_SHELL })
}

// 3. 构建（带 prod 的开关）。
const buildEnv = { ...PROD_BUILD_FLAGS, ...opts.flags, SOURCE_COMMIT: sha }
if (opts.build) {
  console.log(`[release-console] 构建（${Object.entries(buildEnv).map(([k, v]) => `${k}=${v}`).join(' ')}）…`)
  must('pnpm', ['build'], { env: buildEnv, shell: PNPM_SHELL })
}

// 5. 上传 → 6. 叠镜像 → 7. 打回滚 tag → 8. 换 tag 并重启 caddy。
function cut() {
  must('ssh', [opts.host, `mkdir -p ${remoteDir}`])
  must('scp', ['-r', 'dist', `${opts.host}:${remoteDir}/`])
  must('ssh', [
    opts.host,
    `cd ${remoteDir} && printf 'FROM prod-caddy:latest\\nCOPY dist/ /console/\\n' > Dockerfile && docker build -t prod-caddy:console-${sha} .`,
  ])
  must('ssh', [opts.host, `docker tag prod-caddy:latest ${rollbackTag}`])
  must('ssh', [
    opts.host,
    `docker tag prod-caddy:console-${sha} prod-caddy:latest && cd ${opts.prodDir} && docker compose up -d --no-deps caddy`,
  ])
}

// 4. 查身份：这次构建的 version.json 必须自称是 sha，且不能带 mock 的演示 key。
//    dry run 不查 —— 构建还没跑，本地 dist 是上一次的。
if (!APPLY) {
  cut()
  console.log(`[dry-run] 核验：dist/version.json 自称 ${sha}、bundle 无 sk-demo-；线上 curl ${opts.url}/version.json 与 ${opts.url}/ready`)
  console.log(`[release-console] 回滚命令：${rollback}`)
  console.log('[release-console] dry run 结束 —— 加 --apply 才真的切')
  process.exit(0)
}

const versionFile = join(dist, 'version.json')
if (!existsSync(versionFile)) {
  console.error('[release-console] dist/version.json 不存在 —— 构建没跑成')
  process.exit(1)
}
const version = JSON.parse(readFileSync(versionFile, 'utf8'))
if (version.commit !== sha) {
  console.error(`[release-console] dist/version.json 自称 ${version.commit}，要发的是 ${sha} —— 别发错构建`)
  process.exit(1)
}
const assetsDir = join(dist, 'assets')
const leak = []
if (existsSync(assetsDir)) {
  for (const f of readdirSync(assetsDir)) {
    if (!f.endsWith('.js')) continue
    if (readFileSync(join(assetsDir, f), 'utf8').includes('sk-demo-')) leak.push(f)
  }
}
if (leak.length) {
  console.error(`[release-console] bundle 里带 mock 演示 key：${leak.join(', ')} —— VITE_MOCK 必须是 false`)
  process.exit(1)
}

// 5. 上传 → 6. 叠镜像 → 7. 打回滚 tag → 8. 换 tag 并重启 caddy。
must('ssh', [opts.host, `mkdir -p ${remoteDir}`])
must('scp', ['-r', dist, `${opts.host}:${remoteDir}/`])
must('ssh', [
  opts.host,
  `cd ${remoteDir} && printf 'FROM prod-caddy:latest\\nCOPY dist/ /console/\\n' > Dockerfile && docker build -t prod-caddy:console-${sha} .`,
])
must('ssh', [opts.host, `docker tag prod-caddy:latest ${rollbackTag}`])
must('ssh', [
  opts.host,
  `docker tag prod-caddy:console-${sha} prod-caddy:latest && cd ${opts.prodDir} && docker compose up -d caddy`,
])

// 9. 线上核验：版本号必须自称是这次构建，探活必须绿。
const check = (url) => {
  const r = sh('curl', ['-fsS', url])
  return r.stdout.trim()
}

const live = check(`${opts.url}/version.json`)
let liveCommit = null
try {
  liveCommit = JSON.parse(live).commit
} catch {
  liveCommit = null
}
if (liveCommit !== sha) {
  console.error(`[release-console] 线上 version.json 是 ${live ?? '读不到'}（要 ${sha}）—— 回滚：\n${rollback}`)
  process.exit(1)
}
must('curl', ['-fsS', `${opts.url}/ready`])
console.log(`[release-console] 线上已是 ${sha}（回滚 tag：${rollbackTag}）`)
console.log(`[release-console] 回滚命令：${rollback}`)
