import { spawnSync } from 'node:child_process'

export const VIEWPORT = { width: 1920, height: 1080 }

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const TASKKILL_NOT_FOUND_RE = /not found|no running instance|没有找到进程/i
const RETRYABLE_FOCUS_ERROR_RE = /Timeout \d+ms exceeded|not attached to the DOM|Element is not attached/i

export function isProcessGoneTaskkillResult(result) {
  if (!result || result.error) return false
  const output = `${result.stderr ?? ''}\n${result.stdout ?? ''}`
  return TASKKILL_NOT_FOUND_RE.test(output)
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

  let result
  let launchErr = null
  try {
    result = spawnSyncFn('taskkill', ['/PID', String(pid), '/T', '/F'], {
      windowsHide: true,
      encoding: 'utf8',
    })
  } catch (err) {
    launchErr = err
  }

  if (!launchErr && !result?.error) {
    if (result?.status === 0) {
      return { status: 'killed', method: 'taskkill', pid }
    }
    if (isProcessGoneTaskkillResult(result)) {
      return { status: 'already_exited', method: 'taskkill', pid }
    }
  }

  const primaryError =
    launchErr ??
    result?.error ??
    new Error(
      `taskkill exited with status ${result?.status ?? 'unknown'}${
        result?.stderr?.trim() ? `: ${result.stderr.trim()}` : ''
      }`,
    )

  logger.warn?.(`[record] taskkill cleanup failed for pid=${pid}: ${primaryError.message}`)

  if (typeof processKill === 'function') {
    try {
      processKill(pid, 'SIGKILL')
    } catch (err) {
      if (err?.code === 'ESRCH') {
        return { status: 'already_exited', method: 'process.kill', pid, primaryError }
      }
      const message = `Failed to terminate process tree pid=${pid}: taskkill failed (${primaryError.message}) and process.kill fallback failed (${err?.message ?? err})`
      logger.error?.(`[record] ${message}`)
      throw new Error(message, { cause: primaryError })
    }

    let livenessDetail = 'the root process is still alive'
    try {
      processKill(pid, 0)
    } catch (err) {
      if (err?.code !== 'ESRCH') {
        const message = `Failed to terminate process tree pid=${pid}: taskkill failed (${primaryError.message}) and the fallback liveness check failed (${err?.message ?? err})`
        logger.error?.(`[record] ${message}`)
        throw new Error(message, { cause: primaryError })
      }
      livenessDetail = 'the root process has exited'
    }

    const message = `Failed to verify process-tree cleanup pid=${pid}: taskkill failed (${primaryError.message}) and process.kill fallback only terminated the root process (${livenessDetail}); descendant cleanup and port release remain unverified`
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
      await target.scrollIntoViewIfNeeded({ timeout: scrollTimeoutMs })
      if (settleMs > 0) await sleepFn(settleMs)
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
