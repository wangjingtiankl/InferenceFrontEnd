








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
