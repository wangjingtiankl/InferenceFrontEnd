






















import { spawn, execSync } from 'node:child_process'
import { mkdir, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const DEMO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = path.resolve(DEMO_DIR, '..')
const OUT_DIR = path.join(DEMO_DIR, 'out')
const BASE_URL = 'http://localhost:5173'
const PORT = 5173





const VIEWPORT = { width: 1920, height: 1080 }

const CREDENTIALS = { email: 'test@example.com', password: 'Test1234!' }
const DEPLOYMENT_NAME = 'qwen-demo'

const TITLES = {
  login: { zh: '登录控制台', en: 'Sign in to the console' },
  models: { zh: '模型仓库', en: 'Model registry' },
  detection: { zh: '自动检测模型结构', en: 'Automatic model detection' },
  sizing: { zh: '算力规划与成本预估', en: 'GPU sizing & cost preview' },
  deploy: { zh: '创建部署', en: 'Create deployment' },
  ready: { zh: '自动扩容到就绪', en: 'Autoscale to ready' },
  playground: { zh: 'Playground 流式推理', en: 'Playground streaming inference' },
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const elapsed = (t0) => Math.round(Date.now() - t0)
const log = (...a) => console.log(`[record ${String(elapsed(t0)).padStart(6)}ms]`, ...a)

let t0 = Date.now()

function killTree(pid) {
  try {
    spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
  } catch {

  }
}



function freePort() {
  let out = ''
  try {
    out = execSync(`netstat -ano -p tcp | findstr ":${PORT}"`, { windowsHide: true, encoding: 'utf8' })
  } catch {
    return
  }
  const pids = new Set()
  for (const line of out.split('\n')) {
    const cols = line.trim().split(/\s+/)
    if (cols.length >= 5 && cols[3] === 'LISTENING') pids.add(cols[4])
  }
  for (const pid of pids) {
    try {
      const cl = execSync(
        `powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \\"ProcessId=${pid}\\").CommandLine"`,
        { windowsHide: true, encoding: 'utf8' },
      )
      if (/InferenceFrontEnd|InferenceAndTrain|vite/i.test(cl)) {
        console.log(`[record] killing stale dev server pid=${pid} on :${PORT}`)
        killTree(Number(pid))
        sleep(800)
      } else if (cl.trim()) {
        throw new Error(`port ${PORT} is held by an unrelated process pid=${pid}: ${cl.trim().slice(0, 120)} — aborting`)
      }
    } catch (e) {
      if (String(e.message).includes('aborting')) throw e
    }
  }
}

async function waitForReady(proc, timeoutMs = 90_000) {
  const start = Date.now()
  let stderrTail = ''
  proc.stderr?.on('data', (d) => {
    stderrTail = (stderrTail + String(d)).slice(-2000)
  })
  while (Date.now() - start < timeoutMs) {
    if (proc.exitCode !== null) throw new Error(`dev server exited early (code ${proc.exitCode})\n${stderrTail}`)
    try {
      const res = await fetch(`${BASE_URL}/ready`)
      if (res.ok) return
    } catch {

    }
    await sleep(500)
  }
  throw new Error(`dev server not ready after ${timeoutMs}ms\n${stderrTail}`)
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true })

  for (const f of await readdir(OUT_DIR)) {
    if (/^page@.*\.webm$/.test(f) || f === 'recording.webm') await unlink(path.join(OUT_DIR, f)).catch(() => {})
  }
  freePort()

  console.log('[record] spawning dev server (VITE_MOCK=true, port 5173, strictPort)...')
  const dev = spawn('cmd.exe', ['/c', 'pnpm', 'dev', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    env: { ...process.env, VITE_MOCK: 'true' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  dev.stdout.on('data', () => {})
  let exited = false
  dev.on('exit', () => {
    exited = true
  })
  const cleanup = () => {
    if (dev.pid && !exited) killTree(dev.pid)
  }
  process.on('exit', cleanup)
  process.on('SIGINT', () => {
    cleanup()
    process.exit(130)
  })

  try {
    await waitForReady(dev)
    console.log('[record] dev server ready')

    const browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({
      viewport: VIEWPORT,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',



      colorScheme: 'dark',
      recordVideo: { dir: OUT_DIR, size: { ...VIEWPORT } },
    })

    await context.addInitScript(() => localStorage.setItem('locale', 'zh'))




    await context.addInitScript(() => {
      const style = document.createElement('style')
      style.textContent =
        '@keyframes demoRecKeepAlive{0%{opacity:0.02}50%{opacity:0.05}100%{opacity:0.02}}'
      const dot = document.createElement('div')
      dot.setAttribute('aria-hidden', 'true')
      dot.style.cssText =
        'position:fixed;left:0;top:0;width:4px;height:4px;z-index:2147483647;pointer-events:none;background:#888;animation:demoRecKeepAlive 0.5s linear infinite'
      const mount = () => {
        document.documentElement.appendChild(style)
        document.documentElement.appendChild(dot)
      }
      if (document.documentElement) mount()
      else new MutationObserver((_m, obs) => { if (document.documentElement) { obs.disconnect(); mount() } }).observe(document, { childList: true })
    })

    const page = await context.newPage()
    t0 = Date.now()
    await sleep(1000)


    const steps = []
    async function step(id, fn, focusSelector = null) {
      const startMs = elapsed(t0)
      await fn()
      let focusRect = null
      if (focusSelector) {
        try {
          const loc = page.locator(focusSelector).first()


          await loc.scrollIntoViewIfNeeded({ timeout: 3000 })
          await sleep(350)
          const box = await loc.boundingBox()
          if (box && box.width > 0 && box.height > 0) {
            focusRect = {
              x: +(box.x / VIEWPORT.width).toFixed(4),
              y: +(box.y / VIEWPORT.height).toFixed(4),
              w: +(box.width / VIEWPORT.width).toFixed(4),
              h: +(box.height / VIEWPORT.height).toFixed(4),
            }
          }
        } catch {

        }
      }
      const endMs = elapsed(t0)
      const entry = { id, title: TITLES[id], startMs, endMs }
      if (focusSelector) entry.focusSelector = focusSelector
      if (focusRect) entry.focusRect = focusRect
      steps.push(entry)
      log(`${id} [${startMs} → ${endMs}]${focusRect ? ` focus ${JSON.stringify(focusRect)}` : ''}`)
    }


    await step('login', async () => {
      await page.goto(`${BASE_URL}/login`)
      await page.waitForSelector('#phone', { timeout: 30_000 })
      await sleep(1200)


      const ok = await page.evaluate(async (creds) => {
        const res = await fetch('/auth/login', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(creds),
        })
        return res.ok
      }, CREDENTIALS)
      if (!ok) throw new Error('mock /auth/login failed — is VITE_MOCK=true active?')
      await sleep(500)
      await page.goto(`${BASE_URL}/dashboard`)
      await page.waitForSelector('a[href="/models"]', { timeout: 30_000 })
      await sleep(2600)
    }, 'a[href="/models"]')


    await step('models', async () => {
      await page.click('a[href="/models"]')
      await page.waitForSelector('td:has-text("qwen-test")', { timeout: 30_000 })
      await sleep(2000)
    }, 'td:has-text("qwen-test")')


    await step('detection', async () => {
      const row = page.locator('tr', { hasText: 'qwen-test' }).first()
      await row.locator('a', { hasText: '打开' }).click()
      await page.waitForSelector('th:has-text("识别为")', { timeout: 30_000 })
      const v1row = page.locator('tr', { hasText: 'instruct' }).first()
      await v1row.locator('summary', { hasText: '详情' }).click()
      await sleep(2400)
    }, 'tr:has-text("instruct")')


    await step('sizing', async () => {
      const v1row = page.locator('tr', { hasText: 'instruct' }).first()
      await v1row.locator('a', { hasText: '部署' }).click()
      await page.waitForSelector('#sizing-preview-btn', { timeout: 30_000 })
      await page.waitForFunction(() => {
        const b = document.querySelector('#sizing-preview-btn')
        return b && !b.disabled
      }, { timeout: 30_000 })
      await sleep(800)
      await page.click('#sizing-preview-btn')
      await page.locator('text=已预估').first().waitFor({ timeout: 30_000 })
      await sleep(2400)
      await page.click('text=继续到部署')
      await page.waitForSelector('#dep-name:not([disabled])', { timeout: 30_000 })
    }, '#deploy-step-3')


    await step('deploy', async () => {
      const nameInput = page.locator('#dep-name')
      await nameInput.click()
      await nameInput.pressSequentially(DEPLOYMENT_NAME, { delay: 50 })
      await sleep(500)
      await page.locator('#deploy-step-4').getByRole('button', { name: '部署', exact: true }).click()

      await page.waitForSelector(`[role="button"]:has-text("${DEPLOYMENT_NAME}")`, { timeout: 30_000 })
      await sleep(1800)
    }, `[role="button"]:has-text("${DEPLOYMENT_NAME}")`)


    await step('ready', async () => {

      const login = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(CREDENTIALS),
      })
      const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ')
      if (!login.ok || !cookie) throw new Error('node-side mock login for readiness polling failed')
      const orgsRes = await fetch(`${BASE_URL}/orgs`, { headers: { cookie } })
      const orgsJson = await orgsRes.json()

      const orgId = orgsJson.data?.orgs?.[0]?.id ?? orgsJson.data?.[0]?.id
      if (!orgId) throw new Error(`could not resolve org id for readiness polling: ${JSON.stringify(orgsJson).slice(0, 200)}`)
      const deadline = Date.now() + 120_000
      let ready = false
      while (Date.now() < deadline) {
        await sleep(1000)
        const res = await fetch(`${BASE_URL}/deployments?orgId=${orgId}`, { headers: { cookie } })
        const json = await res.json()
        const list = Array.isArray(json.data) ? json.data : (json.data?.deployments ?? [])
        const dep = list.find((d) => d.name === DEPLOYMENT_NAME)
        log(`readiness poll: ${dep ? `${dep.state} (stateChangedAt ${dep.stateChangedAt})` : 'NOT FOUND'}`)
        if (dep?.state === 'ready') {
          ready = true
          break
        }
        if (dep && ['failed', 'cancelled'].includes(dep.state)) throw new Error(`deployment went terminal-failed: ${dep.state}`)
      }
      if (!ready) throw new Error('deployment not ready after 120s')

      await sleep(4000)
    }, `a[href*="/deployments/"]:has-text("${DEPLOYMENT_NAME}")`)


    await step('playground', async () => {
      await page.click('a[href="/playground"]')
      await page.waitForSelector('#deployment', { timeout: 30_000 })
      const chip = page.locator('button', { hasText: DEPLOYMENT_NAME }).first()
      await chip.waitFor({ timeout: 20_000 })
      await chip.click()
      await page.waitForFunction(
        (name) => document.querySelector('#deployment')?.value === name,
        DEPLOYMENT_NAME,
        { timeout: 10_000 },
      )
      const prompt = page.locator('#pg-prompt')
      await prompt.click()
      await prompt.fill('')
      await prompt.pressSequentially('用一句话介绍你自己', { delay: 60 })
      await sleep(500)
      await page.getByRole('button', { name: '运行 — 流式' }).click()

      await page.waitForSelector('text=总计', { timeout: 90_000 })
      await sleep(2600)
    }, 'pre[aria-label]')

    await sleep(800)
    const wallDurationMs = elapsed(t0)

    const video = await page.video()
    await context.close()
    const rawPath = await video.path()
    const finalPath = path.join(OUT_DIR, 'recording.webm')
    if (path.resolve(rawPath) !== path.resolve(finalPath)) await rename(rawPath, finalPath)
    await browser.close()
    log(`video saved: ${finalPath}`)

    await writeFile(path.join(OUT_DIR, 'timeline.json'), JSON.stringify(steps, null, 2) + '\n', 'utf8')
    await writeFile(
      path.join(OUT_DIR, 'meta.json'),
      JSON.stringify(
        {
          recordedAt: new Date().toISOString(),
          uiLang: 'zh',
          baseUrl: BASE_URL,
          viewport: VIEWPORT,
          videoSize: VIEWPORT,
          deploymentName: DEPLOYMENT_NAME,
          videoFile: 'recording.webm',
          wallDurationMs,
          note: 'startMs/endMs are measured from t0 = browser-context creation; footage frame f shows t0 + f/fps.',
        },
        null,
        2,
      ) + '\n',
      'utf8',
    )
    console.log('[record] timeline.json + meta.json written')
  } finally {
    cleanup()
    await sleep(500)
  }
}

main()
  .then(() => {
    console.log('[record] done')
    process.exit(0)
  })
  .catch((e) => {
    console.error('[record] FAILED:', e)
    process.exit(1)
  })
