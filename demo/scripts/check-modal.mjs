// Smoke-test the landing page's demo video modal against a live dev server.
//   node scripts/check-modal.mjs
// Spawns its own dev server on :5174 (VITE_MOCK=true), verifies:
//   - clicking "观看演示" opens the dialog with the zh video
//   - focus lands inside, Esc closes, focus returns to the trigger
//   - locale=en picks demo.en.mp4 (label 观看演示 -> Watch demo)

import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const SCRIPTS = path.dirname(fileURLToPath(import.meta.url))
const DEMO_DIR = path.resolve(SCRIPTS, '..')
const ROOT = path.resolve(DEMO_DIR, '..')
const BASE = 'http://localhost:5174'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function killTree(pid) {
  try {
    spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
  } catch {}
}

const dev = spawn('cmd.exe', ['/c', 'pnpm', 'dev', '--port', '5174', '--strictPort'], {
  cwd: ROOT,
  env: { ...process.env, VITE_MOCK: 'true' },
  stdio: 'ignore',
  windowsHide: true,
})

let failures = 0
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`)
  if (!ok) failures++
}

try {
  const deadline = Date.now() + 60_000
  let up = false
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/ready`)
      if (res.ok) {
        up = true
        break
      }
    } catch {}
    await sleep(500)
  }
  if (!up) throw new Error('dev server on :5174 not ready')
  await sleep(800)

  const browser = await chromium.launch({ headless: true })

  // ── zh ──
  const ctxZh = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await ctxZh.addInitScript(() => localStorage.setItem('locale', 'zh'))
  const page = await ctxZh.newPage()
  await page.goto(`${BASE}/`)
  const trigger = page.getByRole('button', { name: '观看演示' })
  await trigger.waitFor({ timeout: 20_000 })
  await trigger.click()
  const dialog = page.getByRole('dialog')
  await dialog.waitFor({ timeout: 5000 })
  const videoSrc = await page.locator('[role="dialog"] video').getAttribute('src')
  check('zh: dialog opens', await dialog.isVisible())
  check('zh: video src', videoSrc === '/media/demo.zh.mp4')
  const focusedInDialog = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))
  check('zh: focus inside dialog on open', focusedInDialog)
  await page.keyboard.press('Escape')
  check('zh: Esc closes dialog', (await page.getByRole('dialog').count()) === 0)
  const focusRestored = await page.evaluate(() => document.activeElement?.textContent?.includes('观看演示') ?? false)
  check('zh: focus returns to trigger', focusRestored)

  // backdrop click closes
  await trigger.click()
  await dialog.waitFor({ timeout: 5000 })
  await page.mouse.click(30, 450)
  await sleep(200)
  check('zh: backdrop click closes', (await page.getByRole('dialog').count()) === 0)

  // tab trap: open, focus should cycle inside
  await trigger.click()
  await dialog.waitFor({ timeout: 5000 })
  for (let i = 0; i < 6; i++) await page.keyboard.press('Tab')
  const trapped = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))
  check('zh: Tab stays trapped in dialog', trapped)
  await page.keyboard.press('Escape')

  // video attrs
  await trigger.click()
  await dialog.waitFor({ timeout: 5000 })
  const attrs = await page.locator('[role="dialog"] video').evaluate((el) => ({
    controls: el.hasAttribute('controls'),
    preload: el.getAttribute('preload'),
    autoplay: el.hasAttribute('autoplay'),
    playsInline: el.hasAttribute('playsinline'),
  }))
  check('video: controls + preload=none + playsInline + no autoplay', attrs.controls && attrs.preload === 'none' && !attrs.autoplay && attrs.playsInline)
  await page.keyboard.press('Escape')
  await ctxZh.close()

  // ── en ──
  const ctxEn = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' })
  await ctxEn.addInitScript(() => localStorage.setItem('locale', 'en'))
  const pageEn = await ctxEn.newPage()
  await pageEn.goto(`${BASE}/`)
  const triggerEn = pageEn.getByRole('button', { name: 'Watch demo' })
  await triggerEn.waitFor({ timeout: 20_000 })
  await triggerEn.click()
  await pageEn.getByRole('dialog').waitFor({ timeout: 5000 })
  const enSrc = await pageEn.locator('[role="dialog"] video').getAttribute('src')
  check('en: video src', enSrc === '/media/demo.en.mp4')
  await ctxEn.close()

  await browser.close()
} catch (e) {
  console.error('SMOKE ERROR:', e)
  failures++
} finally {
  if (dev.pid) killTree(dev.pid)
}

process.exit(failures === 0 ? 0 : 1)
