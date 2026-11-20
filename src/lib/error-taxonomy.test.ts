// error-taxonomy.spec — one row per known code family asserting kind/action/
// retryAfter + message selection, the cross-family substring/namespace traps,
// and the single rendering convention (formatApiError semantics).
import { describe, expect, it } from 'vitest'
import { ApiError, GatewayApiError, parseErrorInner, type TranslateFn } from '@/lib/api'
import { classifyCode, explainError, isUpstreamUnreachableCode } from '@/lib/error-taxonomy'
import i18n from '@/i18n/index'
import en from '@/locales/en.json'
import zh from '@/locales/zh.json'
import { stubResponse } from '@/test/fetch-stub'

// marker translator — never returns the key itself, so tr() keeps it verbatim
const t: TranslateFn = (key) => `«${key}»`

const api = (code: string, status: number, message = 'boom', retryAfter?: number) =>
  new ApiError({ code, message, status, retryAfter: retryAfter ?? null })
const gw = (code: string, status: number, message = 'boom', retryAfter?: number) =>
  new GatewayApiError({ type: 'api_error', code, message, param: null, retry_after: retryAfter ?? null }, status, retryAfter ?? null)

// transport-shaped response stub — exactly the surface parseErrorInner /
// classifyErrorBody read (status, statusText, headers, one body read), so the
// typed error is the one the wire would have produced. The shape lives in
// src/test/fetch-stub.ts — one implementation for every suite (#38).

// parseErrorInner only throws — capture the typed error it builds
const transportError = (res: Response): Promise<unknown> => parseErrorInner(res).catch((e: unknown) => e)

describe('error taxonomy — auth family', () => {
  it('auth.OTP_RATE_LIMITED → rate-limit with interpolated retry copy', () => {
    const x = explainError(api('auth.OTP_RATE_LIMITED', 429, 'OTP resend too frequent', 5.4), { scope: 'auth', fallback: 'fb', t })
    expect(x.kind).toBe('rate-limit')
    expect(x.retryAfter).toBe(5.4)
    expect(x.message).toBe('«auth.errors.rateLimitedRetry»')
    expect(x.debugCode).toBe('auth.OTP_RATE_LIMITED: OTP resend too frequent')
  })

  it('auth.ACCOUNT_LOCKED → lockout copy from details.unlockAt, then Retry-After', () => {
    const seen: Record<string, unknown>[] = []
    const spy = (key: string, opts?: Record<string, unknown>) => {
      seen.push(opts ?? {})
      return `«${key}»`
    }
    const locked = new ApiError({
      code: 'auth.ACCOUNT_LOCKED',
      message: 'Account locked',
      status: 423,
      details: { retryAfterSeconds: 900, unlockAt: '2030-01-02T03:04:05.000Z' },
    })
    const x = explainError(locked, { scope: 'auth', fallback: 'fb', t: spy })
    expect(x.message).toBe('«auth.errors.accountLockedUntil»')
    expect(seen[0]?.time).toMatch(/^\d{2}[-/]\d{2},? \d{2}:\d{2}$/)
    // Retry-After fallback when the body carries no unlockAt
    const retry = explainError(api('auth.ACCOUNT_LOCKED', 423, 'Account locked', 5.4), { scope: 'auth', fallback: 'fb', t: spy })
    expect(retry.message).toBe('«auth.errors.accountLockedRetry»')
    expect(seen[1]).toEqual({ count: 6 })
    // neither timestamp nor header → copy that states the fact without a time
    expect(explainError(api('auth.ACCOUNT_LOCKED', 423), { scope: 'auth', fallback: 'fb', t }).message).toBe('«auth.errors.accountLocked»')
  })

  it('auth.INVALID_OTP → validation copy; auth.USER_NOT_FOUND → not-found + phone field', () => {
    const otp = explainError(api('auth.INVALID_OTP', 401), { scope: 'auth', fallback: 'fb', t })
    expect(otp.kind).toBe('validation')
    expect(otp.message).toBe('«auth.errors.invalidCode»')
    const missing = explainError(api('auth.USER_NOT_FOUND', 404), { scope: 'auth', fallback: 'fb', t })
    expect(missing.kind).toBe('not-found')
    expect(missing.message).toBe('«auth.errors.phoneNotRegistered»')
    expect(missing.field).toBe('phone')
  })

  it('auth.PHONE_TAKEN → phone field; auth.INVALID_CREDENTIALS → auth kind', () => {
    expect(explainError(api('auth.PHONE_TAKEN', 409), { scope: 'auth', fallback: 'fb', t }).field).toBe('phone')
    const creds = explainError(api('auth.INVALID_CREDENTIALS', 401), { scope: 'auth', fallback: 'fb', t })
    expect(creds.kind).toBe('auth')
    expect(creds.message).toBe('«auth.errors.invalidCredentials»')
  })

  it('unmapped codes keep the status copy rows and the fallback tail', () => {
    expect(explainError(api('auth.MYSTERY', 422), { scope: 'auth', fallback: 'fb', t }).message).toBe('«auth.errors.checkDetails»')
    expect(explainError(api('auth.MYSTERY', 418), { scope: 'auth', fallback: 'fb', t }).message).toBe('fb')
  })

  it('the retry seconds reach the locale, and a missing key degrades to the site fallback', () => {
    const seen: Record<string, unknown>[] = []
    const spy = (key: string, opts?: Record<string, unknown>) => {
      seen.push(opts ?? {})
      return `«${key}»`
    }
    explainError(api('auth.OTP_RATE_LIMITED', 429, 'x', 5.4), { scope: 'auth', fallback: 'fb', t: spy })
    // i18next v23 pluralization: the count drives the _one / _other variant —
    // the old `plural` option hand-glued an "s" onto the number
    expect(seen[0]).toEqual({ count: 6 })
    // i18next returns the key itself for a missing key — the taxonomy must not
    // show it, and it must not fall back to a second English table either
    const missing = (key: string) => key
    expect(explainError(api('auth.INVALID_OTP', 401), { scope: 'auth', fallback: 'fb', t: missing }).message).toBe('fb')
    expect(explainError(api('deployment-lifecycle.OPERATOR_ONLY', 403), { scope: 'deployments', fallback: 'fb', t: missing }).message).toBe('fb')
  })

  it('codeless network failures are matched structurally, with debug details', () => {
    const x = explainError(new TypeError('Failed to fetch'), { scope: 'auth', fallback: 'fb', t })
    expect(x.message).toBe('«auth.errors.networkError»')
    expect(x.debugCode).toBe('Failed to fetch')
  })

  it('malformed wire codes normalize — a null-code flat response displays instead of throwing', async () => {
    const e = await transportError(stubResponse('{"code":null,"message":"Bad input"}', { status: 400, contentType: 'application/json' }))
    expect(e).toBeInstanceOf(ApiError)
    // the auth form path shows its validation copy via the status rows —
    // classifyCode's toUpperCase() never sees the non-string code
    const x = explainError(e, { scope: 'auth', fallback: 'fb', t })
    expect(x.kind).toBe('validation')
    expect(x.message).toBe('«auth.errors.checkEmailPassword»')
    // plain rendering keeps the raw message — no `null: …` prefix
    expect(explainError(e, { fallback: 'fb' }).message).toBe('Bad input')
  })

  it('synthetic http.<status> codes defer to the auth status rows (transport fallbacks)', async () => {
    const e = await transportError(stubResponse('Bad request body', { status: 400, contentType: 'text/plain' }))
    expect((e as ApiError).code).toBe('http.400')
    expect(explainError(e, { scope: 'auth', fallback: 'fb', t }).message).toBe('«auth.errors.checkEmailPassword»')
  })
})

describe('error taxonomy — members family', () => {
  it('org.* member codes map to members copy with not-found/validation kinds', () => {
    expect(explainError(api('org.ALREADY_MEMBER', 409), { scope: 'members', t }).message).toBe('«members.errors.alreadyMember»')
    expect(explainError(api('org.LAST_OWNER', 400), { scope: 'members', t }).message).toBe('«members.errors.lastOwner»')
    expect(explainError(api('org.NOT_A_MEMBER', 404), { scope: 'members', t }).message).toBe('«members.errors.notAMember»')
    const missing = explainError(api('org.USER_NOT_FOUND', 404), { scope: 'members', t })
    expect(missing.kind).toBe('not-found')
    expect(missing.message).toBe('«members.errors.userNotFound»')
    expect(explainError(api('org.ALREADY_MEMBER', 409), { scope: 'members', t }).kind).toBe('validation')
  })

  it('org.NOT_A_MEMBER is TWO facts — the 403 names the caller, the 404 names the target', () => {
    // 403 = the org-guard's membership gate: YOUR session does not belong to
    // that org (fail-closed, an unknown orgId included)
    const forbidden = explainError(api('org.NOT_A_MEMBER', 403), { scope: 'members', t })
    expect(forbidden.kind).toBe('forbidden')
    expect(forbidden.message).toBe('«members.errors.sessionNotInOrg»')
    // 404 = module-org's row check: THAT user is not in the org
    const missing = explainError(api('org.NOT_A_MEMBER', 404), { scope: 'members', t })
    expect(missing.kind).toBe('not-found')
    expect(missing.message).toBe('«members.errors.notAMember»')
    // the code alone cannot tell them apart, so classifyCode (code-only)
    // leaves the leaf to the status rows
    expect(classifyCode('org.NOT_A_MEMBER').kind).toBe('unknown')
  })

  it('an unmapped 403 is forbidden, not unknown and not not-found', () => {
    expect(explainError(api('admin-guard.NOT_OPERATOR', 403)).kind).toBe('forbidden')
    expect(explainError(api('other.OPERATOR_ONLY', 403)).kind).toBe('forbidden')
    // the other status rows are untouched
    expect(explainError(api('mystery.GONE', 404)).kind).toBe('not-found')
  })
})

describe('error taxonomy — contracts family', () => {
  it('contract-settlement.* codes map to contracts copy — the REAL backend dialect', () => {
    // The backend's settlement domain is hyphenated
    // (src/modules/contract-settlement/errors.ts); the camelCase form is the
    // legacy mock dialect and must keep mapping too.
    expect(explainError(api('contract-settlement.ORDER_INVALID_STATE', 409), { scope: 'contracts', t }).message).toBe('«contracts.errors.invalidState»')
    expect(explainError(api('contract-settlement.PAYMENT_OVERPAYS_ORDER', 409), { scope: 'contracts', t }).message).toBe('«contracts.errors.overpays»')
    const missing = explainError(api('contract-settlement.ORDER_NOT_FOUND', 404), { scope: 'contracts', t })
    expect(missing.kind).toBe('not-found')
    expect(missing.message).toBe('«contracts.errors.orderNotFound»')
  })

  it('the legacy camelCase settlement dialect still maps', () => {
    expect(explainError(api('contractSettlement.ORDER_INVALID_STATE', 409), { scope: 'contracts', t }).message).toBe('«contracts.errors.invalidState»')
    expect(explainError(api('contractSettlement.PAYMENT_OVERPAYS_ORDER', 409), { scope: 'contracts', t }).message).toBe('«contracts.errors.overpays»')
    const missing = explainError(api('contractSettlement.ORDER_NOT_FOUND', 404), { scope: 'contracts', t })
    expect(missing.kind).toBe('not-found')
    expect(missing.message).toBe('«contracts.errors.orderNotFound»')
  })
})

describe('error taxonomy — the prepaid balance on the purchase path', () => {
  it('contract-settlement.BALANCE_INSUFFICIENT maps to the top-up copy, not a raw code', () => {
    const refused = explainError(api('contract-settlement.BALANCE_INSUFFICIENT', 409), { scope: 'deployments', t })
    expect(refused.kind).toBe('quota')
    expect(refused.message).toBe('«deployments.error.balanceInsufficient»')
    // A missing balance row is the same remedy (top up) and never a 404 hunt.
    const missing = explainError(api('contract-settlement.BALANCE_NOT_FOUND', 404), { scope: 'deployments', t })
    expect(missing.message).toBe('«deployments.error.balanceNotFound»')
  })
})

describe('error taxonomy — invoices family', () => {
  it('invoicing.* codes map to invoices copy', () => {
    const missing = explainError(api('invoicing.TRADE_NOT_FOUND', 404), { scope: 'invoices', t })
    expect(missing.kind).toBe('not-found')
    expect(missing.message).toBe('«invoices.errors.tradeNotFound»')
    expect(explainError(api('invoicing.TRADE_NOT_CONFIRMED', 400), { scope: 'invoices', t }).message).toBe('«invoices.errors.tradeNotConfirmed»')
    const again = explainError(api('invoicing.INVOICE_ALREADY_REQUESTED', 409), { scope: 'invoices', t })
    expect(again.kind).toBe('validation')
    expect(again.message).toBe('«invoices.errors.alreadyRequested»')
  })
})

describe('error taxonomy — deployments family', () => {
  it('deployment-lifecycle.OPERATOR_ONLY maps to the ADR-0041 operator-gate guidance copy', () => {
    const x = explainError(api('deployment-lifecycle.OPERATOR_ONLY', 403), { scope: 'deployments', fallback: 'fb', t })
    expect(x.message).toBe('«deployments.error.operatorOnly»')
    // the option is hidden for non-operators, so the 403 only reaches a stale
    // session — no retry semantics, just the guidance copy
    // a foreign namespace cannot borrow it; unmapped deployment codes keep
    // formatApiError rendering
    expect(explainError(api('other.OPERATOR_ONLY', 403), { scope: 'deployments', fallback: 'fb', t }).message).toBe('other.OPERATOR_ONLY: boom')
    expect(explainError(api('deployment-lifecycle.DEPLOYMENT_NAME_TAKEN', 409), { scope: 'deployments', fallback: 'fb', t }).message).toBe(
      'deployment-lifecycle.DEPLOYMENT_NAME_TAKEN: boom',
    )
  })

  it('deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE maps to the ADR-0045 remediation copy', () => {
    // ADR-0045: weights live on ModelScope — a dead link is terminal and
    // user-fixable, so the copy names the remediation, never a retry.
    const x = explainError(api('deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE', 502), { scope: 'deployments', fallback: 'fb', t })
    expect(x.message).toBe('«deployments.error.upstreamUnreachable»')
    // the timeline predicate matches the same leaf contract — full code, bare
    // leaf, case-insensitive — and nothing else
    expect(isUpstreamUnreachableCode('deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE')).toBe(true)
    expect(isUpstreamUnreachableCode('upstream_model_unreachable')).toBe(true)
    expect(isUpstreamUnreachableCode('deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE_SOON')).toBe(false)
    expect(isUpstreamUnreachableCode('RUNTIME_LOAD_FAILED')).toBe(false)
    expect(isUpstreamUnreachableCode('')).toBe(false)
  })

  it('deployment-lifecycle.RESERVED_NO_MEASUREMENT maps to the ADR-0052 #56 renewal-refusal copy', () => {
    // A renewal re-reads the basis on the endpoint's own slice; a slice with
    // no current measurement has nothing to renew a promise on. The endpoint
    // keeps serving until its window ends — so the copy states that, and
    // offers no retry.
    const x = explainError(api('deployment-lifecycle.RESERVED_NO_MEASUREMENT', 409), { scope: 'deployments', fallback: 'fb', t })
    expect(x.message).toBe('«deployments.error.noMeasurement»')
    // a foreign namespace cannot borrow it
    expect(explainError(api('other.RESERVED_NO_MEASUREMENT', 409), { scope: 'deployments', fallback: 'fb', t }).message).toBe('other.RESERVED_NO_MEASUREMENT: boom')
  })

  it('deployment-lifecycle.RESERVED_MODEL_OUT_OF_SCOPE maps to the ADR-0069/0070 scope copy', () => {
    // A model above the platform's serving scope is a PRODUCT boundary, not a
    // fault: the copy names both ways out — a smaller model, or the
    // licence/delivery line — and never a retry.
    const x = explainError(api('deployment-lifecycle.RESERVED_MODEL_OUT_OF_SCOPE', 422), { scope: 'deployments', fallback: 'fb', t })
    expect(x.message).toBe('«deployments.error.modelOutOfScope»')
    // a foreign namespace cannot borrow it
    expect(explainError(api('other.RESERVED_MODEL_OUT_OF_SCOPE', 422), { scope: 'deployments', fallback: 'fb', t }).message).toBe('other.RESERVED_MODEL_OUT_OF_SCOPE: boom')
  })

  it('deployment-lifecycle.DEPLOYMENT_NOT_FOUND maps to the "not found" copy, not the wire leaf', () => {
    // a deleted (or never-existed) deployment is terminal: the copy says it in
    // words, so the page never shows `deployment-lifecycle.DEPLOYMENT_NOT_FOUND: …`
    const x = explainError(api('deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 404), { scope: 'deployments', fallback: 'fb', t })
    expect(x.kind).toBe('not-found')
    expect(x.message).toBe('«deploymentDetail.notFound404»')
    // the namespace guard still holds — a foreign namespace keeps the
    // formatApiError rendering, and so does every unmapped deployment leaf
    expect(explainError(api('other.DEPLOYMENT_NOT_FOUND', 404), { scope: 'deployments', fallback: 'fb', t }).message).toBe('other.DEPLOYMENT_NOT_FOUND: boom')
    expect(explainError(api('deployment-lifecycle.DEPLOYMENT_NAME_TAKEN', 409), { scope: 'deployments', fallback: 'fb', t }).message).toBe(
      'deployment-lifecycle.DEPLOYMENT_NAME_TAKEN: boom',
    )
  })
})

describe('error taxonomy — inference family', () => {
  it('gateway codes classify to kinds/actions with retryAfter passthrough', () => {
    expect(explainError(api('api-gateway.MODEL_FIELD_MISSING', 400)).action).toBe('focus-model-field')
    const authMissing = explainError(gw('api-gateway.AUTH_MISSING', 401))
    expect(authMissing.kind).toBe('auth')
    expect(authMissing.action).toBe('focus-api-key')
    const cold = explainError(gw('api-gateway.COLD_START_IN_PROGRESS', 503, 'warming', 5))
    expect(cold.kind).toBe('cold-start')
    expect(cold.retryAfter).toBe(5)
    expect(explainError(gw('api-gateway.COLD_START', 503)).kind).toBe('cold-start')
    expect(explainError(gw('api-gateway.TOKEN_RATE_LIMITED', 429)).kind).toBe('rate-limit')
    expect(explainError(gw('api-gateway.QUOTA_EXCEEDED', 429)).kind).toBe('quota')
    expect(explainError(new TypeError('org.missing')).action).toBeUndefined()
    expect(classifyCode('org.missing').action).toBe('select-org')
  })

  it('unmapped codes fall back to the status classification', () => {
    expect(explainError(gw('upstream.WARMING', 503)).kind).toBe('cold-start')
    expect(explainError(api('mystery.SLOW', 429)).kind).toBe('rate-limit')
    expect(explainError(api('mystery.GONE', 404)).kind).toBe('not-found')
    expect(explainError(api('mystery.ODD', 418)).kind).toBe('unknown')
  })
})

describe('error taxonomy — training family', () => {
  it('quota leaves classify as quota across namespaces; a dead hub base rides the upstream-unreachable leaf (gh #198)', () => {
    expect(explainError(api('training-lifecycle.QUOTA_EXCEEDED', 429)).kind).toBe('quota')
    expect(explainError(api('eval.QUOTA_EXCEEDED', 429)).kind).toBe('quota')
    expect(classifyCode('NO_CAPACITY').kind).toBe('quota')
    // gh #198 retires the pin-first training precondition — an unstaged hub base
    // is refused only when its upstream is definitively dead, under the same leaf
    // the deployment row uses (the matcher is namespace-agnostic, so
    // training-lifecycle hits it too). No pin action is left to classify.
    expect(isUpstreamUnreachableCode('training-lifecycle.UPSTREAM_MODEL_UNREACHABLE')).toBe(true)
    expect(classifyCode('training-lifecycle.BASE_VERSION_NOT_STAGED').action).toBeUndefined()
  })

  it('codeless raw errors fall back to documented wording (useJobActions contract)', () => {
    expect(explainError(new Error('NO_CAPACITY for this gpuType')).kind).toBe('quota')
    // gh #198: the pin-first wording no longer maps to any action.
    expect(explainError(new Error('BASE_VERSION_NOT_STAGED — pin first')).action).toBeUndefined()
    // wording is ignored when a code is present — the code rules decide
    expect(explainError(api('mystery.OTHER', 500, 'NO_CAPACITY mentioned')).kind).toBe('unknown')
  })

  it('transport fallback: raw-text 429 quota wording keeps the quota hint (http.429 is codeless)', async () => {
    const e = await transportError(stubResponse('NO_CAPACITY for this gpuType', { status: 429, contentType: 'text/plain' }))
    expect(e).toBeInstanceOf(ApiError)
    expect((e as ApiError).code).toBe('http.429') // synthetic — the wire sent no code
    // useFailureHints reads kind === 'quota' for JobErrorHint's quota guidance;
    // the status rows alone would have said rate-limit
    expect(explainError(e).kind).toBe('quota')
    // …while a synthetic code without quota wording keeps the status fallback
    expect(explainError(await transportError(stubResponse('slow down', { status: 429, contentType: 'text/plain' }))).kind).toBe('rate-limit')
  })
})

describe('error taxonomy — cross-family traps', () => {
  it('a leaf never matches inside a longer leaf of another family', () => {
    expect(classifyCode('hub.SUBTRADE_NOT_FOUND').kind).toBe('unknown')
    expect(classifyCode('hub.POWER_USER_NOT_FOUND').kind).toBe('unknown')
    expect(classifyCode('pool.RESERVATION_NOT_FOUND_EXTRA').kind).toBe('unknown')
    const sub = explainError(api('invoicing.SUBTRADE_NOT_FOUND', 404), { scope: 'invoices', fallback: 'fb', t })
    expect(sub.message).toBe('invoicing.SUBTRADE_NOT_FOUND: boom')
  })

  it('namespaced codes cannot borrow another family’s copy', () => {
    // auth.USER_NOT_FOUND must not resolve as the member "user not found" copy
    const x = explainError(api('auth.USER_NOT_FOUND', 404), { scope: 'members', fallback: 'fb', t })
    expect(x.message).toBe('auth.USER_NOT_FOUND: boom')
    // …and a foreign namespace cannot borrow the contracts rows
    expect(explainError(api('other.ORDER_NOT_FOUND', 404), { scope: 'contracts', fallback: 'fb', t }).message).toBe('other.ORDER_NOT_FOUND: boom')
    // …and the auth scope guards its rows the same way: org.USER_NOT_FOUND
    // must not become the phone-registration copy
    expect(explainError(api('org.USER_NOT_FOUND', 404), { scope: 'auth', fallback: 'fb', t }).message).toBe('fb')
  })

  it('the same leaf resolves by scope when the code is bare', () => {
    expect(explainError(api('USER_NOT_FOUND', 404), { scope: 'auth', fallback: 'fb', t }).message).toBe('«auth.errors.phoneNotRegistered»')
    expect(explainError(api('USER_NOT_FOUND', 404), { scope: 'members', fallback: 'fb', t }).message).toBe('«members.errors.userNotFound»')
  })
})

describe('error taxonomy — one rendering convention (formatApiError semantics)', () => {
  it('ApiError → code: message with de-dup; GatewayApiError → bare message', () => {
    expect(explainError(api('a.B', 500, 'boom')).message).toBe('a.B: boom')
    expect(explainError(api('a.B', 500, 'a.B: boom')).message).toBe('a.B: boom')
    expect(explainError(gw('a.B', 500, 'boom')).message).toBe('boom')
  })

  it('plain errors render their message; non-errors render the fallback', () => {
    expect(explainError(new Error('kaboom'), { fallback: 'fb' }).message).toBe('kaboom')
    expect(explainError('nope', { fallback: 'fb' }).message).toBe('fb')
  })
})

describe('error taxonomy — the retry copy is a real plural (real i18n instance)', () => {
  // 旧写法把词缀当参数传（{ s, plural }），中文渲染成「5 秒s后重试」。
  // 这里过真的 i18n 实例：i18next v23 按 count 选 _one / _other 变体，
  // 数字必须真的印出来，count=1 与 count=2 必须读得出差别。
  const realT = i18n.t as unknown as TranslateFn

  it('zh renders the retry seconds without a Latin letter glued to 秒', async () => {
    await i18n.changeLanguage('zh')
    const five = explainError(api('auth.OTP_RATE_LIMITED', 429, 'x', 5), { scope: 'auth', fallback: 'fb', t: realT }).message
    expect(five).toContain('5')
    expect(five).toContain('秒')
    expect(five).not.toMatch(/[A-Za-z]/)
    expect(five).not.toBe('fb')
  })

  it('both locales print the number and differ between count=1 and count=2', async () => {
    for (const locale of ['zh', 'en'] as const) {
      await i18n.changeLanguage(locale)
      const one = explainError(api('auth.OTP_RATE_LIMITED', 429, 'x', 1), { scope: 'auth', fallback: 'fb', t: realT }).message
      const two = explainError(api('auth.OTP_RATE_LIMITED', 429, 'x', 2), { scope: 'auth', fallback: 'fb', t: realT }).message
      expect(one, `${locale} 的 count=1 没印出数字`).toContain('1')
      expect(two, `${locale} 的 count=2 没印出数字`).toContain('2')
      expect(one, `${locale}：count=1 与 count=2 渲染成同一串字`).not.toBe(two)
      expect(one).not.toBe('fb')
      expect(two).not.toBe('fb')
    }
  })
})

describe('error taxonomy — training family', () => {
  it('training-lifecycle.JOB_NOT_FOUND maps to the "not found" copy, not the wire leaf', () => {
    const x = explainError(api('training-lifecycle.JOB_NOT_FOUND', 404), { scope: 'training', fallback: 'fb', t })
    expect(x.kind).toBe('not-found')
    expect(x.message).toBe('«trainingDetail.notFoundTitle»')
    // the namespace guard holds — a foreign namespace keeps the raw rendering
    expect(explainError(api('other.JOB_NOT_FOUND', 404), { scope: 'training', fallback: 'fb', t }).message).toBe('other.JOB_NOT_FOUND: boom')
  })

  it('each resume verdict maps to its own copy — one sentence per fact', () => {
    // POST /training/jobs/{jobId}/resume answers with a VERDICT, and the four
    // refusals have four different remedies. The page used to paste one
    // blanket "not enough resources" suffix on every resume ApiError, which
    // asserted an OOM the wire never claimed (ADR-0076).
    const cases: readonly [string, number, string][] = [
      ['training-lifecycle.NON_RECOVERABLE_FAILURE', 409, 'trainingDetail.oomNonRecoverable'],
      ['training-lifecycle.RESUME_LIMIT_EXCEEDED', 409, 'trainingDetail.resumeLimitReached'],
      ['training-lifecycle.INVALID_STATE_TRANSITION', 409, 'trainingDetail.staleState'],
      ['training-lifecycle.CHECKPOINT_NOT_FOUND', 404, 'trainingDetail.noCheckpoint'],
    ]
    const seen = new Set<string>()
    for (const [code, status, key] of cases) {
      const x = explainError(api(code, status), { scope: 'training', fallback: 'fb', t })
      expect(x.message, code).toBe(`«${key}»`)
      seen.add(x.message)
    }
    // Four codes, four sentences — no two verdicts collapse onto the same copy.
    expect(seen.size).toBe(cases.length)
    // The 404 is a missing thing; the 409s are refusals, not faults.
    expect(explainError(api('training-lifecycle.CHECKPOINT_NOT_FOUND', 404)).kind).toBe('not-found')
  })

  it('an unmapped training code keeps the raw rendering, with no resource wording', () => {
    // The dead-hub-base leaf has no training copy row (the deployments family
    // owns it) — resume must not dress it up as an out-of-resources refusal.
    const x = explainError(api('training-lifecycle.UPSTREAM_MODEL_UNREACHABLE', 422), { scope: 'training', fallback: 'fb', t })
    expect(x.message).toBe('training-lifecycle.UPSTREAM_MODEL_UNREACHABLE: boom')
    expect(x.message).not.toContain('oomNonRecoverable')
  })
})

describe('error taxonomy — locale keys exist (no new keys)', () => {
  const KEYS = [
    'auth.errors.rateLimitedRetry_one',
    'auth.errors.rateLimitedRetry_other',
    'auth.errors.rateLimited',
    'auth.errors.invalidCode',
    'auth.errors.phoneNotRegistered',
    'auth.errors.phoneTaken',
    'auth.errors.invalidPhone',
    'auth.errors.smsUnavailable',
    'auth.errors.invalidCredentials',
    'auth.errors.alreadyExists',
    'auth.errors.checkEmailPassword',
    'auth.errors.checkDetails',
    'auth.errors.serverError',
    'auth.errors.networkError',
    'members.errors.alreadyMember',
    'members.errors.lastOwner',
    'members.errors.userNotFound',
    'members.errors.notAMember',
    'members.errors.sessionNotInOrg',
    'contracts.errors.invalidState',
    'contracts.errors.overpays',
    'contracts.errors.orderNotFound',
    'invoices.errors.tradeNotFound',
    'invoices.errors.tradeNotConfirmed',
    'invoices.errors.alreadyRequested',
    'deployments.error.operatorOnly',
    'deployments.error.upstreamUnreachable',
    'deployments.error.noMeasurement',
    'deployments.error.modelOutOfScope',
    'deploymentDetail.notFound404',
    'trainingDetail.notFoundTitle',
    'trainingDetail.oomNonRecoverable',
    'trainingDetail.resumeLimitReached',
    'trainingDetail.staleState',
    'trainingDetail.noCheckpoint',
  ]

  it('every mapped key resolves in both locales', () => {
    const lookup = (obj: unknown, key: string): unknown =>
      key.split('.').reduce<unknown>((acc, part) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[part] : undefined), obj)
    for (const key of KEYS) {
      expect(lookup(en, key), `en.${key}`).toBeTypeOf('string')
      expect(lookup(zh, key), `zh.${key}`).toBeTypeOf('string')
    }
  })
})
