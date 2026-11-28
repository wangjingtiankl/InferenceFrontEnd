// Scripted product-demo recording for the Togence console.
//
//   node scripts/record.mjs
//
// 1. frees :5173 if a previous run of THIS repo left a vite there (idempotent re-runs)
// 2. spawns `pnpm dev` (VITE_MOCK=true, strict port 5173), polls /ready
// 3. records Playwright chromium: viewport 1280x720 at deviceScaleFactor 2 ->
//    2560x1440 webm (text stays crisp when Remotion zooms), saved to demo/out/
// 4. walks the story: login -> models -> detection -> sizing -> deploy -> ready
//    -> playground SSE, timestamping each step against t0 = context creation
// 5. writes demo/out/timeline.json (steps array, spec shape:
//    [{ id, title:{zh,en}, startMs, endMs, focusSelector?, focusRect? }]) and
//    demo/out/meta.json (recording environment + raw video path)
//
// Login note: the console's only sign-in surface is phone OTP (the
// email/password forms were removed on 2026-10-22), and the seeded demo
// account does answer it — but the recording does not type a code. It shows
// /login, then authenticates test@example.com via the mock's still-live
// POST /auth/login route from inside the page, and continues in the console.
//
// The script idles 1s after context creation before navigating, so video time
// maps 1:1 to (Date.now() - t0): footage frame f == t0 + f/fps seconds.

import { spawn, spawnSync, execSync } from 'node:child_process'
import { mkdir, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DEMO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = path.resolve(DEMO_DIR, '..')
const OUT_DIR = path.join(DEMO_DIR, 'out')
const BASE_URL = 'http://localhost:5173'
const PORT = 5173

// Record at the OUTPUT resolution, 1:1. Playwright video frames carry CSS-pixel
// resolution only (deviceScaleFactor does not supersample them; a videoSize
// larger than the viewport pads instead of scales), so 1920x1080 is the sharpest
// source a 1080p master can get.
export const VIEWPORT = { width: 1920, height: 1080 }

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

const TASKKILL_NOT_FOUND_RE = /not found|no running instance|没有找到进程/i
const RETRYABLE_FOCUS_ERROR_RE = /Timeout \d+ms exceeded|not attached to the DOM|Element is not attached/i

export function isProcessGoneTaskkillResult(result) {
  if (!result || result.error) return false
  if (result.status === 128) return true
  if (result.status !== 0) {
    const output = `${result.stderr ?? ''}\n${result.stdout ?? ''}`
    return TASKKILL_NOT_FOUND_RE.test(output)
  }
  return false
}

export function killTree(pid, options = {}) {
  if (!Number.isInteger(pid) || pid <= 0) {
    throw new RangeError(`Invalid PID for killTree: ${pid}`)
  }

  const {
    platform = process.platform,
    spawnSyncFn = spawnSync,
    processKill = process.kill.bind(process),
    logger = console,
  } = options

  if (platform !== 'win32') {
    try {
      processKill(-pid, 'SIGKILL')
      return { status: 'killed', method: 'posix-group', pid }
    } catch (groupErr) {
      if (groupErr?.code !== 'ESRCH') {
        const message = `Failed to terminate process group -${pid}: ${groupErr?.message ?? groupErr}`
        logger.error?.(`[record] ${message}`)
        throw new Error(message, { cause: groupErr })
      }
    }

    try {
      processKill(pid, 'SIGKILL')
      return { status: 'killed', method: 'posix-pid', pid }
    } catch (pidErr) {
      if (pidErr?.code === 'ESRCH') {
        return { status: 'already_exited', method: 'posix-pid', pid }
      }
      const message = `Failed to terminate process ${pid}: ${pidErr?.message ?? pidErr}`
      logger.error?.(`[record] ${message}`)
      throw new Error(message, { cause: pidErr })
    }
  }

  let res
  let launchErr = null
  try {
    res = spawnSyncFn('taskkill', ['/PID', String(pid), '/T', '/F'], {
      windowsHide: true,
      encoding: 'utf8',
    })
  } catch (err) {
    launchErr = err
  }

  if (!launchErr && !res?.error) {
    if (res?.status === 0) {
      return { status: 'killed', method: 'taskkill', pid }
    }
    if (isProcessGoneTaskkillResult(res)) {
      return { status: 'already_exited', method: 'taskkill', pid }
    }
  }

  const primaryError =
    launchErr ??
    res?.error ??
    new Error(
      `taskkill exited with status ${res?.status ?? 'unknown'}${
        res?.stderr?.trim() ? `: ${res.stderr.trim()}` : ''
      }`,
    )

  logger.warn?.(`[record] taskkill cleanup failed for pid=${pid}: ${primaryError.message}`)

  if (typeof processKill === 'function') {
    let fallbackErr = null
    try {
      processKill(pid, 'SIGKILL')
    } catch (err) {
      fallbackErr = err
    }

    if (!fallbackErr) {
      let verifiedGone = false
      let verifyErr = null
      try {
        processKill(pid, 0)
      } catch (err) {
        if (err?.code === 'ESRCH') {
          verifiedGone = true
        } else {
          verifyErr = err
        }
      }

      if (verifiedGone) {
        return { status: 'killed_via_fallback', method: 'process.kill', pid, primaryError }
      }

      const verifyDetail = verifyErr
        ? `liveness check failed (${verifyErr.message})`
        : `process ${pid} is still alive`
      const message = `Failed to terminate process tree pid=${pid}: taskkill failed (${primaryError.message}) and process.kill fallback could not verify termination (${verifyDetail})`
      logger.error?.(`[record] ${message}`)
      throw new Error(message, { cause: primaryError })
    }

    const message = `Failed to terminate process tree pid=${pid}: taskkill failed (${primaryError.message}) and process.kill fallback failed (${fallbackErr?.message ?? fallbackErr})`
    logger.error?.(`[record] ${message}`)
    throw new Error(message, { cause: primaryError })
  }

  const message = `Failed to terminate process tree pid=${pid}: taskkill failed (${primaryError.message})`
  logger.error?.(`[record] ${message}`)
  throw new Error(message, { cause: primaryError })
}

export function normalizeFocusRect(box, viewport = VIEWPORT) {
  if (!box || box.width <= 0 || box.height <= 0) return null
  return {
    x: +(box.x / viewport.width).toFixed(4),
    y: +(box.y / viewport.height).toFixed(4),
    w: +(box.width / viewport.width).toFixed(4),
    h: +(box.height / viewport.height).toFixed(4),
  }
}

export function isRetryableFocusError(err) {
  if (!err) return false
  if (err.name === 'TimeoutError') return true
  return RETRYABLE_FOCUS_ERROR_RE.test(String(err.message ?? ''))
}

export async function measureFocusRect(page, focusSelector, options = {}) {
  if (!focusSelector) return null

  const {
    stepId = 'unknown',
    viewport = VIEWPORT,
    scrollTimeoutMs = 3000,
    settleMs = 350,
    maxRetries = 1,
    sleepFn = sleep,
    warn = (...args) => console.warn(...args),
  } = options

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const locator = page.locator(focusSelector)
    let count
    try {
      count = await locator.count()
    } catch (err) {
      throw new Error(
        `Focus measurement failed for step "${stepId}" (selector "${focusSelector}"): ${err?.message ?? err}`,
        { cause: err },
      )
    }

    if (count === 0) {
      warn(`[record] focus skipped (${stepId}): selector "${focusSelector}" matched 0 elements`)
      return null
    }

    const target = locator.first()
    try {
      // Short timeout: live pages re-render constantly (poll pulses), and the
      // default 30s stability wait once stalled a step by exactly 30s.
      await target.scrollIntoViewIfNeeded({ timeout: scrollTimeoutMs })
      if (settleMs > 0) await sleepFn(settleMs) // let smooth scroll / layout settle so the box matches what's on screen
      const box = await target.boundingBox()
      const rect = normalizeFocusRect(box, viewport)
      if (!rect) {
        const reason = !box
          ? 'null boundingBox'
          : `zero-sized boundingBox (${box.width}x${box.height})`
        warn(`[record] focus skipped (${stepId}): selector "${focusSelector}" returned ${reason}`)
        return null
      }
      return rect
    } catch (err) {
      if (isRetryableFocusError(err)) {
        const remaining = await locator.count().catch(() => null)
        if (remaining === 0) {
          warn(
            `[record] focus skipped (${stepId}): selector "${focusSelector}" detached before measurement`,
          )
          return null
        }
        if (attempt < maxRetries) {
          warn(
            `[record] focus measurement retry ${attempt + 1}/${maxRetries} (${stepId}, "${focusSelector}"): ${err?.message ?? err}`,
          )
          continue
        }
      }
      throw new Error(
        `Focus measurement failed for step "${stepId}" (selector "${focusSelector}"): ${err?.message ?? err}`,
        { cause: err },
      )
    }
  }

  return null
}

// Re-runs must not collide with a dev server left behind by a crashed run —
// kill :5173 listeners only when their command line belongs to this repo.
function freePort() {
  let out = ''
  try {
    out = execSync(`netstat -ano -p tcp | findstr ":${PORT}"`, { windowsHide: true, encoding: 'utf8' })
  } catch {
    return // findstr exits 1 when nothing matches -> port free
  }
  const pids = new Set()
  for (const line of out.split('\n')) {
    const cols = line.trim().split(/\s+/)
    if (cols.length >= 5 && cols[3] === 'LISTENING') pids.add(cols[4])
  }
  for (const pid of pids) {
    let cl = ''
    try {
      cl = execSync(
        `powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \\"ProcessId=${pid}\\").CommandLine"`,
        { windowsHide: true, encoding: 'utf8' },
      )
    } catch {
      continue
    }
    if (/InferenceFrontEnd|InferenceAndTrain|vite/i.test(cl)) {
      console.log(`[record] killing stale dev server pid=${pid} on :${PORT}`)
      killTree(Number(pid))
      sleep(800)
    } else if (cl.trim()) {
      throw new Error(`port ${PORT} is held by an unrelated process pid=${pid}: ${cl.trim().slice(0, 120)} — aborting`)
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
      /* not up yet */
    }
    await sleep(500)
  }
  throw new Error(`dev server not ready after ${timeoutMs}ms\n${stderrTail}`)
}

export async function main() {
  const { chromium } = await import('playwright')

  await mkdir(OUT_DIR, { recursive: true })
  // idempotent re-runs: drop aborted-run videos (only recording.webm + json survive a full run)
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
  dev.stdout.on('data', () => {}) // drained; /ready is the source of truth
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
      // Dark console: the Playground's dark terminal pre is unreadable with the
      // light theme's ink-on-terminal contrast, and dark matches the landing
      // page's blueprint aesthetic in the final cut.
      colorScheme: 'dark',
      recordVideo: { dir: OUT_DIR, size: { ...VIEWPORT } },
    })
    // Pin UI language deterministically (src/i18n/config.ts LOCALE_KEY)
    await context.addInitScript(() => localStorage.setItem('locale', 'zh'))
    // Playwright's screencast only emits frames on repaint, so quiet stretches
    // compress the video timeline (observed 72.5s wall -> 63s media). A 4px dot
    // animating between two near-invisible opacities keeps the compositor
    // producing frames, which keeps video time == wall time for subtitle sync.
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
    await sleep(1000) // spec: video starts at context creation; idle 1s so t0 alignment is trivial

    /** Record one story step: timestamps + optional focus rect (normalized to viewport). */
    const steps = []
    async function step(id, fn, focusSelector = null) {
      const startMs = elapsed(t0)
      await fn()
      const focusRect = await measureFocusRect(page, focusSelector, {
        stepId: id,
        viewport: VIEWPORT,
      })
      const endMs = elapsed(t0)
      const entry = { id, title: TITLES[id], startMs, endMs }
      if (focusSelector) entry.focusSelector = focusSelector
      if (focusRect) entry.focusRect = focusRect
      steps.push(entry)
      log(`${id} [${startMs} → ${endMs}]${focusRect ? ` focus ${JSON.stringify(focusRect)}` : ''}`)
    }

    // ── 1. login ────────────────────────────────────────────────────────────
    await step('login', async () => {
      await page.goto(`${BASE_URL}/login`)
      await page.waitForSelector('#phone', { timeout: 30_000 })
      await sleep(1200) // let the viewer read the login surface
      // Seed demo session via the mock's live email login route (no longer a
      // console UI surface), then continue.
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
      await sleep(2600) // dashboard KPI count-ups finish
    }, 'a[href="/models"]')

    // ── 2. models ───────────────────────────────────────────────────────────
    await step('models', async () => {
      await page.click('a[href="/models"]')
      await page.waitForSelector('td:has-text("qwen-test")', { timeout: 30_000 })
      await sleep(2000)
    }, 'td:has-text("qwen-test")')

    // ── 3. detection (open qwen-test, expand v1 detection details) ─────────
    await step('detection', async () => {
      const row = page.locator('tr', { hasText: 'qwen-test' }).first()
      await row.locator('a', { hasText: '打开' }).click()
      await page.waitForSelector('th:has-text("识别为")', { timeout: 30_000 })
      const v1row = page.locator('tr', { hasText: 'instruct' }).first()
      await v1row.locator('summary', { hasText: '详情' }).click()
      await sleep(2400)
    }, 'tr:has-text("instruct")')

    // ── 4. sizing (deploy link -> wizard step 3 -> plan preview) ───────────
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
      await sleep(2400) // plan card: GPU type x count, tp/pp, price
      await page.click('text=继续到部署')
      await page.waitForSelector('#dep-name:not([disabled])', { timeout: 30_000 })
    }, '#deploy-step-3')

    // ── 5. deploy (name it, submit, row appears in creating state) ─────────
    await step('deploy', async () => {
      const nameInput = page.locator('#dep-name')
      await nameInput.click()
      await nameInput.pressSequentially(DEPLOYMENT_NAME, { delay: 50 })
      await sleep(500)
      await page.locator('#deploy-step-4').getByRole('button', { name: '部署', exact: true }).click()
      // list rows are div[role=button] (src/components/ui/list-row.tsx) — not anchors
      await page.waitForSelector(`[role="button"]:has-text("${DEPLOYMENT_NAME}")`, { timeout: 30_000 })
      await sleep(1800)
    }, `[role="button"]:has-text("${DEPLOYMENT_NAME}")`)

    // ── 6. ready (mock state machine: creating 2s -> provisioning 3s -> loading 3s) ──
    await step('ready', async () => {
      // Poll the mock API from Node (session cookie by hand — Secure cookie, like curl).
      const login = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(CREDENTIALS),
      })
      const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ')
      if (!login.ok || !cookie) throw new Error('node-side mock login for readiness polling failed')
      const orgsRes = await fetch(`${BASE_URL}/orgs`, { headers: { cookie } })
      const orgsJson = await orgsRes.json()
      // mock wire: {success:true, data:{orgs:[...]}}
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
      // UI polls every 3s — hold long enough for the badge flip to be on screen.
      await sleep(4000)
    }, `a[href*="/deployments/"]:has-text("${DEPLOYMENT_NAME}")`)

    // ── 7. playground (pick deployment, type prompt, stream SSE) ───────────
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
      // Stream finished marker: the TTFB/total badge renders "总计 Xms"
      await page.waitForSelector('text=总计', { timeout: 90_000 })
      await sleep(2600) // show the finished answer + timing badges
    }, 'pre[aria-label]')

    await sleep(800) // tail padding before the outro card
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

const isDirectRun =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))

if (isDirectRun) {
  main()
    .then(() => {
      console.log('[record] done')
      process.exit(0)
    })
    .catch((e) => {
      console.error('[record] FAILED:', e)
      process.exit(1)
    })
}
