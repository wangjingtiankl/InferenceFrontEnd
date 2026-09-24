// Caller-layer request policy for gateway inference — frontend-contract §4.3
// ("503 cold_start + 429 handled by caller"). gatewayFetch stays retry-free;
// behind one call this module owns:
//   · 503 cold start — hold with a countdown, then exactly ONE abortable retry
//   · 429 rate limit  — arm the retry countdown with the parsed Retry-After
//   · non-OK response — normalize every wire dialect (gateway {error:{type,code}},
//     SaasKit {error:{code}} and flat {code,message}, unrecognized JSON, raw
//     text) into ApiError / GatewayApiError via api.ts's shared classifier —
//     no envelope probing here or in pages.
// Retry-After is parsed exactly once per response: api.ts `parseRetryAfter`.
import { ApiError, GatewayApiError, parseErrorInner, parseRetryAfter } from '@/lib/api'

/** Cold-start hold when the wire carries no usable Retry-After. */
const DEFAULT_HOLD_SECONDS = 5

export type RequestPolicyOptions = {
  signal: AbortSignal
  /** Cold-start hold beginning — arm the cold UI + countdown display. */
  onColdStartHold: (seconds: number) => void
  /** Cold hold over (retried, failed, or aborted) — clear the cold UI. */
  onColdStartEnd: () => void
  /** Rate limited — arm the retry countdown (`null` when Retry-After is absent/invalid). */
  onRateLimited: (seconds: number | null) => void
}

// A thrown typed 503 — either wire dialect — is the cold-start signal (§4.3):
// hold, then retry once. Class-based matching alone would drop the SaasKit
// {error:{code}} dialect (classified ApiError) out of the hold, so this keys on
// the status across both error classes.
function isColdStart503(e: unknown): e is ApiError | GatewayApiError {
  return (e instanceof ApiError || e instanceof GatewayApiError) && e.status === 503
}

// Abortable hold — settles after `ms`, or promptly with AbortError once the
// signal fires (even if it fired before the hold began). Both exits clear the
// timeout and drop the listener, so an aborted run never leaves a dangling
// timer or listener behind. Executor form: two settlement sources plus
// bidirectional cleanup, and the repo's lib (ES2022) predates
// Promise.withResolvers typing.
function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    let timeoutId = 0
    function onAbort() {
      window.clearTimeout(timeoutId)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    timeoutId = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

// The ONE 503 hold→retry: arm the countdown UI, hold for the wire's
// Retry-After (defaulting to DEFAULT_HOLD_SECONDS), retry exactly once. The
// retried attempt's outcome surfaces as-is — a second 503 becomes a typed
// error instead of holding again.
async function holdThenRetryOnce(
  doFetch: (signal: AbortSignal) => Promise<Response>,
  retryAfter: number | null | undefined,
  opts: RequestPolicyOptions,
): Promise<Response> {
  const seconds =
    retryAfter !== null && retryAfter !== undefined && Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter
      : DEFAULT_HOLD_SECONDS
  opts.onColdStartHold(seconds)
  try {
    await abortableSleep(seconds * 1000, opts.signal)
    if (opts.signal.aborted) throw new DOMException('Aborted', 'AbortError')
    return await doFetch(opts.signal)
  } finally {
    opts.onColdStartEnd()
  }
}

// One attempt with cold-start awareness: a 503 — thrown typed in either wire
// dialect (gatewayFetch classifies non-OK through api.ts's shared classifier)
// or returned by a plain doFetch — takes the single hold→retry above; anything
// else surfaces untouched.
async function attemptWithColdStart(
  doFetch: (signal: AbortSignal) => Promise<Response>,
  opts: RequestPolicyOptions,
): Promise<Response> {
  let res: Response
  try {
    res = await doFetch(opts.signal)
  } catch (e) {
    if (isColdStart503(e)) return holdThenRetryOnce(doFetch, e.retryAfter, opts)
    throw e
  }
  if (res.status === 503) return holdThenRetryOnce(doFetch, parseRetryAfter(res), opts)
  return res
}

/**
 * Inference request behind the caller-layer policy: cold-start hold + single
 * retry on 503, Retry-After countdown arming on 429, and typed errors
 * (ApiError / GatewayApiError) for every non-OK outcome — classified by the
 * transport or normalized here for returned responses.
 */
export async function requestWithPolicy(
  doFetch: (signal: AbortSignal) => Promise<Response>,
  opts: RequestPolicyOptions,
): Promise<Response> {
  try {
    const res = await attemptWithColdStart(doFetch, opts)
    if (!res.ok) await parseErrorInner(res) // always throws the typed error
    return res
  } catch (e) {
    // 429 countdown arming — with the same parsed Retry-After the typed error
    // carries (header via parseRetryAfter, or the gateway envelope's retry_after).
    if ((e instanceof ApiError || e instanceof GatewayApiError) && e.status === 429) {
      opts.onRateLimited(e.retryAfter ?? null)
    }
    throw e
  }
}
