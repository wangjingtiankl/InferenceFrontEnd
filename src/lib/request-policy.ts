import { ApiError, GatewayApiError, parseErrorInner, parseRetryAfter } from '@/lib/api'

const DEFAULT_HOLD_SECONDS = 5

export type RequestPolicyOptions = {
  signal: AbortSignal
  onColdStartHold: (seconds: number) => void
  onColdStartEnd: () => void
  onRateLimited: (seconds: number | null) => void
}

function isColdStart503(e: unknown): e is ApiError | GatewayApiError {
  return (e instanceof ApiError || e instanceof GatewayApiError) && e.status === 503
}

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

export async function requestWithPolicy(
  doFetch: (signal: AbortSignal) => Promise<Response>,
  opts: RequestPolicyOptions,
): Promise<Response> {
  try {
    const res = await attemptWithColdStart(doFetch, opts)
    if (!res.ok) await parseErrorInner(res)
    return res
  } catch (e) {
    if ((e instanceof ApiError || e instanceof GatewayApiError) && e.status === 429) {
      opts.onRateLimited(e.retryAfter ?? null)
    }
    throw e
  }
}
