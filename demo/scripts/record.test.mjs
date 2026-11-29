import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  VIEWPORT,
  isProcessGoneTaskkillResult,
  killTree,
  measureFocusRect,
  normalizeFocusRect,
} from './record.mjs'

function makeLogger() {
  const warnings = []
  const errors = []
  return {
    warnings,
    errors,
    logger: {
      warn: (...args) => warnings.push(args.join(' ')),
      error: (...args) => errors.push(args.join(' ')),
    },
  }
}

describe('killTree (#81)', () => {
  it('rejects invalid PIDs', () => {
    assert.throws(() => killTree(0), RangeError)
    assert.throws(() => killTree(-5), RangeError)
    assert.throws(() => killTree(Number.NaN), RangeError)
  })

  it('treats Windows taskkill exit 0 as killed', () => {
    const calls = []
    const res = killTree(4321, {
      platform: 'win32',
      spawnSyncFn: (cmd, args) => {
        calls.push([cmd, args])
        return { status: 0, stdout: 'SUCCESS', stderr: '' }
      },
      processKill: () => {
        throw new Error('fallback should not be called')
      },
    })
    assert.deepEqual(res, { status: 'killed', method: 'taskkill', pid: 4321 })
    assert.deepEqual(calls, [['taskkill', ['/PID', '4321', '/T', '/F']]])
  })

  it('treats Windows taskkill exit 128 (process not found) as harmless already_exited', () => {
    const { warnings, errors, logger } = makeLogger()
    const res = killTree(9876, {
      platform: 'win32',
      spawnSyncFn: () => ({
        status: 128,
        stdout: '',
        stderr: 'ERROR: The process "9876" not found.',
      }),
      processKill: () => {
        throw new Error('fallback should not be called')
      },
      logger,
    })
    assert.deepEqual(res, { status: 'already_exited', method: 'taskkill', pid: 9876 })
    assert.equal(warnings.length, 0)
    assert.equal(errors.length, 0)
  })

  it('does not treat access-denied or empty exit 128 output as process-not-found', () => {
    assert.equal(
      isProcessGoneTaskkillResult({ status: 128, stdout: '', stderr: 'ERROR: Access is denied.' }),
      false,
    )
    assert.equal(isProcessGoneTaskkillResult({ status: 128, stdout: '', stderr: '' }), false)

    const { logger } = makeLogger()
    assert.throws(
      () =>
        killTree(9877, {
          platform: 'win32',
          spawnSyncFn: () => ({ status: 128, stdout: '', stderr: 'ERROR: Access is denied.' }),
          processKill: () => {
            throw Object.assign(new Error('EPERM: operation not permitted'), { code: 'EPERM' })
          },
          logger,
        }),
      /Access is denied[\s\S]*EPERM/,
    )
  })

  it('recognizes localized Chinese taskkill not-found messages', () => {
    assert.equal(
      isProcessGoneTaskkillResult({
        status: 1,
        stderr: '错误: 没有找到进程 "1234"。',
        stdout: '',
      }),
      true,
    )
  })

  it('reports and throws clearly on simulated taskkill launch failure when fallback also fails', () => {
    const { warnings, errors, logger } = makeLogger()
    const launchError = Object.assign(new Error('spawnSync taskkill ENOENT'), { code: 'ENOENT' })
    const killError = Object.assign(new Error('EPERM: operation not permitted'), { code: 'EPERM' })

    assert.throws(
      () =>
        killTree(5555, {
          platform: 'win32',
          spawnSyncFn: () => ({ error: launchError, status: null, stdout: '', stderr: '' }),
          processKill: () => {
            throw killError
          },
          logger,
        }),
      (err) => {
        assert.match(err.message, /pid=5555/)
        assert.match(err.message, /ENOENT/)
        assert.match(err.message, /EPERM/)
        assert.equal(err.cause, launchError)
        return true
      },
    )
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /taskkill cleanup failed/)
    assert.equal(errors.length, 1)
  })

  it('treats fallback ESRCH as harmless already_exited', () => {
    const { warnings, errors, logger } = makeLogger()
    const launchError = Object.assign(new Error('spawnSync taskkill ENOENT'), { code: 'ENOENT' })
    const killCalls = []

    const res = killTree(6666, {
      platform: 'win32',
      spawnSyncFn: () => ({ error: launchError, status: null, stdout: '', stderr: '' }),
      processKill: (pid, sig) => {
        killCalls.push([pid, sig])
        throw Object.assign(new Error('ESRCH'), { code: 'ESRCH' })
      },
      logger,
    })

    assert.deepEqual(res, {
      status: 'already_exited',
      method: 'process.kill',
      pid: 6666,
      primaryError: launchError,
    })
    assert.deepEqual(killCalls, [[6666, 'SIGKILL']])
    assert.equal(warnings.length, 1)
    assert.equal(errors.length, 0)
  })

  it('never reports tree cleanup success when only root termination is verified', () => {
    const { warnings, errors, logger } = makeLogger()
    const launchError = Object.assign(new Error('spawnSync taskkill ENOENT'), { code: 'ENOENT' })

    assert.throws(
      () =>
        killTree(6667, {
          platform: 'win32',
          spawnSyncFn: () => ({ error: launchError, status: null, stdout: '', stderr: '' }),
          processKill: (pid, sig) => {
            if (sig === 0) throw Object.assign(new Error('ESRCH'), { code: 'ESRCH' })
          },
          logger,
        }),
      /descendant cleanup and port release remain unverified/,
    )
    assert.equal(warnings.length, 1)
    assert.equal(errors.length, 1)
  })

  it('fails clearly if fallback runs after taskkill error but process remains alive', () => {
    const { warnings, errors, logger } = makeLogger()
    const launchError = Object.assign(new Error('spawnSync taskkill ENOENT'), { code: 'ENOENT' })

    assert.throws(
      () =>
        killTree(7777, {
          platform: 'win32',
          spawnSyncFn: () => ({ error: launchError, status: null, stdout: '', stderr: '' }),
          processKill: () => {
          },
          logger,
        }),
      /still alive/,
    )
    assert.equal(warnings.length, 1)
    assert.equal(errors.length, 1)
  })

  it('treats POSIX ESRCH as harmless already_exited and surfaces EPERM', () => {
    const esrch = Object.assign(new Error('No such process'), { code: 'ESRCH' })
    const res = killTree(8888, {
      platform: 'linux',
      processKill: () => {
        throw esrch
      },
    })
    assert.deepEqual(res, { status: 'already_exited', method: 'posix-pid', pid: 8888 })

    const { errors, logger } = makeLogger()
    const eperm = Object.assign(new Error('Operation not permitted'), { code: 'EPERM' })
    assert.throws(
      () =>
        killTree(8888, {
          platform: 'linux',
          processKill: () => {
            throw eperm
          },
          logger,
        }),
      /Operation not permitted/,
    )
    assert.equal(errors.length, 1)
  })
})

describe('measureFocusRect (#82)', () => {
  it('returns null without warning when no selector is provided', async () => {
    const warnings = []
    const rect = await measureFocusRect({}, null, {
      stepId: 'noop',
      warn: (msg) => warnings.push(msg),
    })
    assert.equal(rect, null)
    assert.equal(warnings.length, 0)
  })

  it('returns normalized focus rectangle for a valid selector', async () => {
    const warnings = []
    let scrolled = false
    const page = {
      locator: (selector) => {
        assert.equal(selector, '#target')
        return {
          count: async () => 1,
          first: () => ({
            scrollIntoViewIfNeeded: async ({ timeout }) => {
              assert.equal(timeout, 3000)
              scrolled = true
            },
            boundingBox: async () => ({ x: 192, y: 108, width: 960, height: 540 }),
          }),
        }
      },
    }

    const rect = await measureFocusRect(page, '#target', {
      stepId: 'models',
      viewport: VIEWPORT,
      settleMs: 0,
      warn: (msg) => warnings.push(msg),
    })

    assert.equal(scrolled, true)
    assert.deepEqual(rect, { x: 0.1, y: 0.1, w: 0.5, h: 0.5 })
    assert.equal(warnings.length, 0)
  })

  it('tolerates a missing optional selector and emits a concise diagnostic', async () => {
    const warnings = []
    let scrollCalled = false
    const page = {
      locator: () => ({
        count: async () => 0,
        first: () => ({
          scrollIntoViewIfNeeded: async () => {
            scrollCalled = true
          },
        }),
      }),
    }

    const rect = await measureFocusRect(page, '#missing-el', {
      stepId: 'sizing',
      settleMs: 0,
      warn: (msg) => warnings.push(msg),
    })

    assert.equal(rect, null)
    assert.equal(scrollCalled, false)
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /sizing/)
    assert.match(warnings[0], /#missing-el/)
    assert.match(warnings[0], /matched 0 elements/)
  })

  it('tolerates null or zero-sized bounding boxes with a concise diagnostic', async () => {
    for (const box of [null, { x: 10, y: 20, width: 0, height: 40 }, { x: 10, y: 20, width: 40, height: 0 }]) {
      const warnings = []
      const page = {
        locator: () => ({
          count: async () => 1,
          first: () => ({
            scrollIntoViewIfNeeded: async () => {},
            boundingBox: async () => box,
          }),
        }),
      }

      const rect = await measureFocusRect(page, '.hidden-card', {
        stepId: 'deploy',
        settleMs: 0,
        warn: (msg) => warnings.push(msg),
      })

      assert.equal(rect, null)
      assert.equal(warnings.length, 1)
      assert.match(warnings[0], /deploy/)
      assert.match(warnings[0], /\.hidden-card/)
    }
  })

  it('retries once on transient detachment/timeout errors and succeeds if recovered', async () => {
    const warnings = []
    let attempts = 0
    const page = {
      locator: () => ({
        count: async () => 1,
        first: () => ({
          scrollIntoViewIfNeeded: async () => {
            attempts += 1
            if (attempts === 1) {
              throw new Error('Element is not attached to the DOM')
            }
          },
          boundingBox: async () => ({ x: 96, y: 54, width: 480, height: 270 }),
        }),
      }),
    }

    const rect = await measureFocusRect(page, '.re-rendered', {
      stepId: 'ready',
      settleMs: 0,
      maxRetries: 1,
      warn: (msg) => warnings.push(msg),
    })

    assert.equal(attempts, 2)
    assert.deepEqual(rect, { x: 0.05, y: 0.05, w: 0.25, h: 0.25 })
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /retry 1\/1/)
  })

  it('fails visibly on unexpected Playwright errors without swallowing them', async () => {
    const warnings = []
    const fatalErr = new Error('Target page, context or browser has been closed')
    const page = {
      locator: () => ({
        count: async () => 1,
        first: () => ({
          scrollIntoViewIfNeeded: async () => {
            throw fatalErr
          },
        }),
      }),
    }

    await assert.rejects(
      () =>
        measureFocusRect(page, 'pre[aria-label]', {
          stepId: 'playground',
          settleMs: 0,
          warn: (msg) => warnings.push(msg),
        }),
      (err) => {
        assert.match(err.message, /playground/)
        assert.match(err.message, /pre\[aria-label\]/)
        assert.match(err.message, /Target page, context or browser has been closed/)
        assert.equal(err.cause, fatalErr)
        return true
      },
    )
    assert.equal(warnings.length, 0)
  })

  it('fails visibly if retryable TimeoutError persists past maxRetries', async () => {
    const warnings = []
    const timeoutErr = Object.assign(new Error('locator.scrollIntoViewIfNeeded: Timeout 3000ms exceeded.'), {
      name: 'TimeoutError',
    })
    let attempts = 0
    const page = {
      locator: () => ({
        count: async () => 1,
        first: () => ({
          scrollIntoViewIfNeeded: async () => {
            attempts += 1
            throw timeoutErr
          },
        }),
      }),
    }

    await assert.rejects(
      () =>
        measureFocusRect(page, '#stalled', {
          stepId: 'detection',
          settleMs: 0,
          maxRetries: 1,
          warn: (msg) => warnings.push(msg),
        }),
      /Timeout 3000ms exceeded/,
    )
    assert.equal(attempts, 2)
    assert.equal(warnings.length, 1)
  })
})

describe('normalizeFocusRect', () => {
  it('normalizes coordinates to 4 decimal places and rejects zero dimensions', () => {
    assert.deepEqual(
      normalizeFocusRect({ x: 100, y: 200, width: 300, height: 400 }, { width: 1000, height: 1000 }),
      { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
    )
    assert.equal(normalizeFocusRect({ x: 0, y: 0, width: 0, height: 10 }), null)
    assert.equal(normalizeFocusRect(null), null)
  })
})
