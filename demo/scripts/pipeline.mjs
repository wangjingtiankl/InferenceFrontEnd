// One-command demo rebuild: record -> render (zh + en).
//
//   pnpm --dir demo run demo:render
//
// Idempotent: aborts the previous dev server on :5173 (repo-owned only),
// re-records the whole story, re-renders both language masters into
// <repo>/public/media/. Recording artifacts stay in demo/out/ (gitignored);
// the two mp4s land in the main app's public/media/ for commit.

import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPTS = path.dirname(fileURLToPath(import.meta.url))
const NODE = process.execPath

function runScript(file) {
  return new Promise((resolve, reject) => {
    const child = spawn(NODE, [file], { stdio: 'inherit', windowsHide: true })
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${path.basename(file)} exited with code ${code}`))))
  })
}

const t0 = Date.now()
try {
  await runScript(path.join(SCRIPTS, 'record.mjs'))
  await runScript(path.join(SCRIPTS, 'render.mjs'))
  console.log(`[pipeline] all done in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
} catch (e) {
  console.error('[pipeline] FAILED:', e.message)
  process.exit(1)
}
