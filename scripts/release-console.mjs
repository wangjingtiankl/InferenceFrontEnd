




























import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')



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


const PNPM_SHELL = process.platform === 'win32'
if (opts.verify) {
  console.log('[release-console] 跑闸门 pnpm verify …')
  must('pnpm', ['verify'], { shell: PNPM_SHELL })
}


const buildEnv = { ...PROD_BUILD_FLAGS, ...opts.flags, SOURCE_COMMIT: sha }
if (opts.build) {
  console.log(`[release-console] 构建（${Object.entries(buildEnv).map(([k, v]) => `${k}=${v}`).join(' ')}）…`)
  must('pnpm', ['build'], { env: buildEnv, shell: PNPM_SHELL })
}


function cut() {
  must('ssh', [opts.host, `mkdir -p ${remoteDir}`])
  must('scp', ['-r', 'dist', `${opts.host}:${remoteDir}/`])
  must('ssh', [
    opts.host,
    `cd ${remoteDir} && printf 'FROM prod-caddy:latest\\nRUN rm -rf /console/*\\nCOPY dist/ /console/\\n' > Dockerfile && docker build -t prod-caddy:console-${sha} .`,
  ])
  must('ssh', [opts.host, `docker tag prod-caddy:latest ${rollbackTag}`])
  must('ssh', [
    opts.host,
    `docker tag prod-caddy:console-${sha} prod-caddy:latest && cd ${opts.prodDir} && docker compose up -d --no-deps caddy`,
  ])
}



if (!APPLY) {
  cut()
  console.log(`[dry-run] 核验：dist/version.json 自称 ${sha}、bundle 无 sk-demo-、无 .map；线上 curl ${opts.url}/version.json 与 ${opts.url}/ready`)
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
const mapLeak = []
const walkDist = (dir) => {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name)
    if (ent.isDirectory()) walkDist(p)
    else if (ent.name.endsWith('.map')) mapLeak.push(p)
  }
}
if (existsSync(dist)) walkDist(dist)
if (mapLeak.length) {
  console.error(`[release-console] dist 里带 .map 文件：${mapLeak.join(', ')} —— vite.config.ts 的 sourcemap 必须是 false，发布产物不公开源映射`)
  process.exit(1)
}




cut()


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
