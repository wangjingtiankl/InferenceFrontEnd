import { describe, expect, it } from 'vitest'
import { ApiError, GatewayApiError, parseErrorInner, type TranslateFn } from '@/lib/api'
import { classifyCode, explainError, explainEvalRunError, explainFieldIssues, explainStoredError, isUpstreamUnreachableCode } from '@/lib/error-taxonomy'
import i18n from '@/i18n/index'
import en from '@/locales/en.json'
import zh from '@/locales/zh.json'
import { stubResponse } from '@/test/fetch-stub'

const t: TranslateFn = (key) => `«${key}»`

const api = (code: string, status: number, message = 'boom', retryAfter?: number) =>
  new ApiError({ code, message, status, retryAfter: retryAfter ?? null })
const gw = (code: string, status: number, message = 'boom', retryAfter?: number) =>
  new GatewayApiError({ type: 'api_error', code, message, param: null, retry_after: retryAfter ?? null }, status, retryAfter ?? null)


const transportError = (res: Response): Promise<unknown> => parseErrorInner(res).catch((e: unknown) => e)

describe('error taxonomy — auth family', () => {
  it('auth.OTP_RATE_LIMITED → rate-limit with interpolated retry copy', () => {
    const x = explainError(api('auth.OTP_RATE_LIMITED', 429, 'OTP resend too frequent', 5.4), { scope: 'auth', fallback: 'fb', t })
    expect(x.kind).toBe('rate-limit')
    expect(x.retryAfter).toBe(5.4)
    expect(x.message).toBe('«auth.errors.rateLimitedRetry»')
    expect(x.debugCode).toBe('auth.OTP_RATE_LIMITED: OTP resend too frequent')
  })

  it('core.RATE_LIMITED / auth.RATE_LIMITED (429) → rate-limit copy in auth scope', () => {
    const core = explainError(api('core.RATE_LIMITED', 429, 'Too many requests', 3), { scope: 'auth', fallback: 'fb', t })
    expect(core.kind).toBe('rate-limit')
    expect(core.message).toBe('«auth.errors.rateLimitedRetry»')
    const auth = explainError(api('auth.RATE_LIMITED', 429, 'Too many requests'), { scope: 'auth', fallback: 'fb', t })
    expect(auth.kind).toBe('rate-limit')
    expect(auth.message).toBe('«auth.errors.rateLimited»')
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
    const retry = explainError(api('auth.ACCOUNT_LOCKED', 423, 'Account locked', 5.4), { scope: 'auth', fallback: 'fb', t: spy })
    expect(retry.message).toBe('«auth.errors.accountLockedRetry»')
    expect(seen[1]).toEqual({ count: 6 })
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
    expect(seen[0]).toEqual({ count: 6 })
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
    const x = explainError(e, { scope: 'auth', fallback: 'fb', t })
    expect(x.kind).toBe('validation')
    expect(x.message).toBe('«auth.errors.checkEmailPassword»')
    expect(explainError(e, { fallback: 'fb' }).message).toBe('Bad input')
  })

  it('synthetic http.<status> codes defer to the auth status rows (transport fallbacks)', async () => {
    const e = await transportError(stubResponse('Bad request body', { status: 400, contentType: 'text/plain' }))
    expect((e as ApiError).code).toBe('http.400')
    expect(explainError(e, { scope: 'auth', fallback: 'fb', t }).message).toBe('«auth.errors.checkEmailPassword»')
  })
})

describe('error taxonomy — members family', () => {
  it('core.INVALID_ARGUMENT maps to the UUID field copy', () => {
    expect(explainError(api('core.INVALID_ARGUMENT', 400), { scope: 'members', t }).message).toBe('«members.errors.invalidUserId»')
  })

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
    const forbidden = explainError(api('org.NOT_A_MEMBER', 403), { scope: 'members', t })
    expect(forbidden.kind).toBe('forbidden')
    expect(forbidden.message).toBe('«members.errors.sessionNotInOrg»')
    const missing = explainError(api('org.NOT_A_MEMBER', 404), { scope: 'members', t })
    expect(missing.kind).toBe('not-found')
    expect(missing.message).toBe('«members.errors.notAMember»')
    expect(classifyCode('org.NOT_A_MEMBER').kind).toBe('unknown')
  })

  it('an unmapped 403 is forbidden, not unknown and not not-found', () => {
    expect(explainError(api('admin-guard.NOT_OPERATOR', 403)).kind).toBe('forbidden')
    expect(explainError(api('other.OPERATOR_ONLY', 403)).kind).toBe('forbidden')
    expect(explainError(api('mystery.GONE', 404)).kind).toBe('not-found')
  })
})

describe('error taxonomy — model registry family', () => {
  it('maps every model-registry code to tenant copy', () => {
    const cases: readonly [string, number, string][] = [
      ['model-registry.MODEL_NOT_FOUND', 404, 'models.errors.modelNotFound'],
      ['model-registry.VERSION_NOT_FOUND', 404, 'models.errors.versionNotFound'],
      ['model-registry.VERSION_NOT_AVAILABLE', 409, 'models.errors.versionNotAvailable'],
      ['model-registry.INVALID_STATE_TRANSITION', 409, 'models.errors.invalidStateTransition'],
      ['model-registry.INVALID_BASE_VERSION', 422, 'models.errors.invalidBaseVersion'],
    ]
    for (const [code, status, key] of cases) {
      expect(explainError(api(code, status), { scope: 'models', fallback: 'fb', t }).message, code).toBe(`«${key}»`)
    }
  })

  it('does not borrow model-registry copy for a foreign namespace', () => {
    expect(explainError(api('other.MODEL_NOT_FOUND', 404), { scope: 'models', fallback: 'fb', t }).message).toBe('other.MODEL_NOT_FOUND: boom')
  })
})

describe('error taxonomy — stored backend errors', () => {
  it('maps stored failure codes and never falls back to the stored sentence', () => {
    expect(explainStoredError('deployment-lifecycle.RUNTIME_LOAD_FAILED', t, 'fallback')).toBe('«deploymentDetail.timeline.runtimeLoadFailed»')
    expect(explainStoredError('serving-dispatch.LOAD_FAILED', t, 'fallback')).toBe('«deploymentDetail.timeline.runtimeLoadFailed»')
    expect(explainStoredError('gpu-sourcing.NO_CAPACITY', t, 'fallback')).toBe('«deployments.error.noCapacity»')
    expect(explainStoredError('billing.INSUFFICIENT_BALANCE', t, 'fallback')).toBe('«deployments.error.balanceInsufficient»')
    expect(explainStoredError('deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE', t, 'fallback')).toBe('«deployments.error.upstreamUnreachable»')
    expect(explainStoredError('model-registry.INVALID_BASE_VERSION', t, 'fallback')).toBe('«models.errors.invalidBaseVersion»')
  })

  it('routes shared gpu-sizing/admin-guard namespaces by matching rule without losing deployment copy', () => {
    expect(explainStoredError('gpu-sizing.DEDICATED_PROFILE_CONFLICT', t, 'fallback')).toBe('«adminDedicatedProfiles.errors.conflict»')
    expect(explainStoredError('gpu-sizing.DEDICATED_PROFILE_NOT_FOUND', t, 'fallback')).toBe('«adminDedicatedProfiles.errors.notFound»')
    expect(explainStoredError('gpu-sizing.INSUFFICIENT_CAPACITY', t, 'fallback')).toBe('«deployments.error.insufficientCapacity»')
    expect(explainStoredError('gpu-sizing.INSUFFICIENT_VRAM', t, 'fallback')).toBe('«deployments.error.insufficientMemory»')
    expect(explainStoredError('gpu-sizing.GPU_TYPE_UNAVAILABLE', t, 'fallback')).toBe('«deployments.error.gpuTypeUnavailable»')
    expect(explainStoredError('admin-guard.NOT_OPERATOR', t, 'fallback')).toBe('«deployments.error.operatorOnly»')
    expect(explainStoredError('deployment-lifecycle.PROVISIONING_FAILED', t, 'fallback')).toBe('«deploymentDetail.timeline.provisioningFailed»')
  })

  it('uses the localized fallback for missing and unknown stored codes', () => {
    expect(explainStoredError(null, t, 'fallback')).toBe('fallback')
    expect(explainStoredError('provider.PRIVATE_DIAGNOSTIC', t, 'fallback')).toBe('fallback')
  })
})

describe('error taxonomy — contracts family', () => {
  it('contract-settlement.* codes map to contracts copy — the REAL backend dialect', () => {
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
  it('deployment-lifecycle.OPERATOR_ONLY maps to the ADR-0556 operator-gate guidance copy', () => {
    const x = explainError(api('deployment-lifecycle.OPERATOR_ONLY', 403), { scope: 'deployments', fallback: 'fb', t })
    expect(x.message).toBe('«deployments.error.operatorOnly»')
    expect(explainError(api('other.OPERATOR_ONLY', 403), { scope: 'deployments', fallback: 'fb', t }).message).toBe('other.OPERATOR_ONLY: boom')
    expect(explainError(api('deployment-lifecycle.DEPLOYMENT_NAME_TAKEN', 409), { scope: 'deployments', fallback: 'fb', t }).message).toBe(
      'deployment-lifecycle.DEPLOYMENT_NAME_TAKEN: boom',
    )
  })

  it('deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE maps to the ADR-0557 remediation copy', () => {
    const x = explainError(api('deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE', 502), { scope: 'deployments', fallback: 'fb', t })
    expect(x.message).toBe('«deployments.error.upstreamUnreachable»')
    expect(isUpstreamUnreachableCode('deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE')).toBe(true)
    expect(isUpstreamUnreachableCode('upstream_model_unreachable')).toBe(true)
    expect(isUpstreamUnreachableCode('deployment-lifecycle.UPSTREAM_MODEL_UNREACHABLE_SOON')).toBe(false)
    expect(isUpstreamUnreachableCode('RUNTIME_LOAD_FAILED')).toBe(false)
    expect(isUpstreamUnreachableCode('')).toBe(false)
  })

  it('deployment-lifecycle.RESERVED_NO_MEASUREMENT maps to the ADR-0558 #56 renewal-refusal copy', () => {
    const x = explainError(api('deployment-lifecycle.RESERVED_NO_MEASUREMENT', 409), { scope: 'deployments', fallback: 'fb', t })
    expect(x.message).toBe('«deployments.error.noMeasurement»')
    expect(explainError(api('other.RESERVED_NO_MEASUREMENT', 409), { scope: 'deployments', fallback: 'fb', t }).message).toBe('other.RESERVED_NO_MEASUREMENT: boom')
  })

  it('deployment-lifecycle.DEPLOYMENT_NOT_FOUND maps to the "not found" copy, not the wire leaf', () => {
    const x = explainError(api('deployment-lifecycle.DEPLOYMENT_NOT_FOUND', 404), { scope: 'deployments', fallback: 'fb', t })
    expect(x.kind).toBe('not-found')
    expect(x.message).toBe('«deploymentDetail.notFound404»')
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
    expect(isUpstreamUnreachableCode('training-lifecycle.UPSTREAM_MODEL_UNREACHABLE')).toBe(true)
    expect(classifyCode('training-lifecycle.BASE_VERSION_NOT_STAGED').action).toBeUndefined()
  })

  it('codeless raw errors fall back to documented wording (useJobActions contract)', () => {
    expect(explainError(new Error('NO_CAPACITY for this gpuType')).kind).toBe('quota')
    expect(explainError(new Error('BASE_VERSION_NOT_STAGED — pin first')).action).toBeUndefined()
    expect(explainError(api('mystery.OTHER', 500, 'NO_CAPACITY mentioned')).kind).toBe('unknown')
  })

  it('transport fallback: raw-text 429 quota wording keeps the quota hint (http.429 is codeless)', async () => {
    const e = await transportError(stubResponse('NO_CAPACITY for this gpuType', { status: 429, contentType: 'text/plain' }))
    expect(e).toBeInstanceOf(ApiError)
    expect((e as ApiError).code).toBe('http.429')
    expect(explainError(e).kind).toBe('quota')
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
    const x = explainError(api('auth.USER_NOT_FOUND', 404), { scope: 'members', fallback: 'fb', t })
    expect(x.message).toBe('auth.USER_NOT_FOUND: boom')
    expect(explainError(api('other.ORDER_NOT_FOUND', 404), { scope: 'contracts', fallback: 'fb', t }).message).toBe('other.ORDER_NOT_FOUND: boom')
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
    expect(explainError(api('other.JOB_NOT_FOUND', 404), { scope: 'training', fallback: 'fb', t }).message).toBe('other.JOB_NOT_FOUND: boom')
  })

  it('training-lifecycle.BASE_MODEL_OUT_OF_SCOPE maps to the scope copy, not the wire sentence (gh #319)', () => {
    const x = explainError(api('training-lifecycle.BASE_MODEL_OUT_OF_SCOPE', 400), { scope: 'training', fallback: 'fb', t })
    expect(x.kind).toBe('validation')
    expect(x.message).toBe('«training.errors.baseOutOfScope»')
    expect(explainError(api('other.BASE_MODEL_OUT_OF_SCOPE', 400), { scope: 'training', fallback: 'fb', t }).message).toBe(
      'other.BASE_MODEL_OUT_OF_SCOPE: boom',
    )
  })

  it('each resume verdict maps to its own copy — one sentence per fact', () => {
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
    expect(seen.size).toBe(cases.length)
    expect(explainError(api('training-lifecycle.CHECKPOINT_NOT_FOUND', 404)).kind).toBe('not-found')
  })

  it('an unmapped training code keeps the raw rendering, with no resource wording', () => {
    const x = explainError(api('training-lifecycle.UPSTREAM_MODEL_UNREACHABLE', 422), { scope: 'training', fallback: 'fb', t })
    expect(x.message).toBe('training-lifecycle.UPSTREAM_MODEL_UNREACHABLE: boom')
    expect(x.message).not.toContain('oomNonRecoverable')
  })
})

describe('error taxonomy — projects family', () => {
  it('projects.PROJECT_NOT_FOUND maps to the not-found copy, not the wire sentence', () => {
    const x = explainError(api('projects.PROJECT_NOT_FOUND', 404), { scope: 'projects', fallback: 'fb', t })
    expect(x.kind).toBe('not-found')
    expect(x.message).toBe('«projects.detail.notFound»')
    expect(explainError(api('other.PROJECT_NOT_FOUND', 404), { scope: 'projects', fallback: 'fb', t }).message).toBe(
      'other.PROJECT_NOT_FOUND: boom',
    )
  })
})

describe('error taxonomy — observability family', () => {
  it('maps observability deployment and training not-found codes to localized copy', () => {
    const deployment = explainError(api('observability.DEPLOYMENT_NOT_FOUND', 404), { scope: 'observability', fallback: 'fb', t })
    expect(deployment.kind).toBe('not-found')
    expect(deployment.message).toBe('«deploymentDetail.notFound404»')

    const training = explainError(api('observability.JOB_NOT_FOUND', 404), { scope: 'observability', fallback: 'fb', t })
    expect(training.kind).toBe('not-found')
    expect(training.message).toBe('«trainingDetail.notFoundTitle»')
    expect(explainError(api('other.DEPLOYMENT_NOT_FOUND', 404), { scope: 'observability', fallback: 'fb', t }).message).toBe(
      'other.DEPLOYMENT_NOT_FOUND: boom',
    )
  })
})

describe('error taxonomy — eval run errorCode copy', () => {
  it('maps the documented run-level codes to their own localised sentences', () => {
    const cases: readonly [string, string][] = [
      ['eval.EVAL_OUTPUT_TRUNCATED', 'eval.runErrors.EVAL_OUTPUT_TRUNCATED'],
      ['eval.RECOVERY_EXHAUSTED', 'eval.runErrors.RECOVERY_EXHAUSTED'],
      ['eval.NO_CAPACITY', 'eval.runErrors.NO_CAPACITY'],
      ['eval.EVAL_EXECUTION_FAILED', 'eval.runErrors.EVAL_EXECUTION_FAILED'],
      ['eval.DATASET_UNAVAILABLE', 'eval.runErrors.DATASET_UNAVAILABLE'],
    ]
    const seen = new Set<string>()
    for (const [code, key] of cases) {
      const msg = explainEvalRunError(code, t, 'raw')
      expect(msg, code).toBe(`«${key}»`)
      seen.add(msg)
    }
    expect(seen.size).toBe(cases.length)
  })

  it('output-cap copy distinguishes incomplete versions from settled versions in both locales', () => {
    expect(zh.eval.runErrors.EVAL_OUTPUT_TRUNCATED).toContain('结算以报告明细为准')
    expect(zh.eval.runErrors.EVAL_OUTPUT_TRUNCATED).toContain('按量结算仅计已完成版本')
    expect(zh.eval.runErrors.EVAL_OUTPUT_TRUNCATED).not.toContain('该次评测不计费')
    expect(en.eval.runErrors.EVAL_OUTPUT_TRUNCATED).toContain('settlement follows the report breakdown')
    expect(en.eval.runErrors.EVAL_OUTPUT_TRUNCATED).toContain('pay-as-you-go runs bill completed versions only')
    expect(en.eval.runErrors.EVAL_OUTPUT_TRUNCATED).not.toContain('it is unbilled')
  })

  it('unknown codes use the localized fallback, never the stored sentence', () => {
    expect(explainEvalRunError('eval.SOMETHING_ELSE', t, 'localized fallback')).toBe('«eval.runErrors.UNKNOWN_FAILURE»')
  })

  it('legacy rows without an errorCode use localized fallback copy', () => {
    expect(explainEvalRunError(null, t, 'raw sentence')).toBe('«eval.runErrors.UNCODED_FAILURE»')
    expect(explainEvalRunError(undefined, t, 'raw sentence')).toBe('«eval.runErrors.UNCODED_FAILURE»')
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
    'members.errors.invalidUserId',
    'members.errors.alreadyMember',
    'members.errors.lastOwner',
    'members.errors.userNotFound',
    'members.errors.notAMember',
    'members.errors.sessionNotInOrg',
    'models.errors.modelNotFound',
    'models.errors.versionNotFound',
    'models.errors.versionNotAvailable',
    'models.errors.invalidStateTransition',
    'models.errors.invalidBaseVersion',
    'contracts.errors.invalidState',
    'contracts.errors.overpays',
    'contracts.errors.orderNotFound',
    'invoices.errors.tradeNotFound',
    'invoices.errors.tradeNotConfirmed',
    'invoices.errors.alreadyRequested',
    'deployments.error.operatorOnly',
    'deployments.error.upstreamUnreachable',
    'deployments.error.noMeasurement',
    'deployments.error.balanceInsufficient',
    'deployments.error.noCapacity',
    'deployments.error.providerUnavailable',
    'deploymentDetail.notFound404',
    'deploymentDetail.timeline.runtimeLoadFailed',
    'deploymentDetail.timeline.provisioningFailed',
    'deploymentDetail.timeline.deploymentFailed',
    'deploymentDetail.timeline.unknownFailure',
    'projects.detail.notFound',
    'eval.runErrors.EVAL_OUTPUT_TRUNCATED',
    'eval.runErrors.RECOVERY_EXHAUSTED',
    'eval.runErrors.NO_CAPACITY',
    'eval.runErrors.EVAL_EXECUTION_FAILED',
    'eval.runErrors.DATASET_UNAVAILABLE',
    'eval.runErrors.UNKNOWN_FAILURE',
    'trainingDetail.notFoundTitle',
    'trainingDetail.oomNonRecoverable',
    'trainingDetail.resumeLimitReached',
    'trainingDetail.staleState',
    'trainingDetail.noCheckpoint',
    'training.errors.baseOutOfScope',
    'common.validation.fieldIssue',
    'common.validation.greaterThan',
    'common.validation.atLeast',
    'common.validation.lessThan',
    'common.validation.atMost',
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

describe('error taxonomy — the wire details name the field and the bound (gh #101)', () => {
  const interpolating: TranslateFn = (key, opts) =>
    opts ? `${key}:${Object.entries(opts).map(([k, v]) => `${k}=${String(v)}`).join(',')}` : key

  const tooSmall = (path: string[], inclusive = false) =>
    new ApiError({
      code: 'core.INVALID_ARGUMENT',
      message: 'Invalid request arguments',
      status: 400,
      details: [{ code: 'too_small', type: 'number', minimum: 0, inclusive, path, message: 'Number must be greater than 0' }],
    })

  const labels: Record<string, string> = { datasetRows: 'Dataset rows', epochs: 'Epochs' }

  it('a too_small issue reaches the field label, the rule key and the bound', () => {
    expect(explainFieldIssues(tooSmall(['datasetRows']), interpolating, (p) => labels[p] ?? null)).toEqual([
      'common.validation.fieldIssue:field=Dataset rows,rule=common.validation.greaterThan:min=0',
    ])
  })

  it('an inclusive bound maps to the "at least" rule', () => {
    const [first] = explainFieldIssues(tooSmall(['epochs'], true), interpolating, (p) => labels[p] ?? null)
    expect(first).toContain('common.validation.atLeast')
  })

  it('an unknown issue code keeps the wire sentence verbatim', () => {
    const e = new ApiError({
      code: 'core.INVALID_ARGUMENT',
      message: 'Invalid request arguments',
      status: 400,
      details: [{ code: 'custom', path: ['method'], message: 'method must be one of lora|qlora' }],
    })
    expect(explainFieldIssues(e, interpolating, () => null)).toEqual([
      'common.validation.fieldIssue:field=method,rule=method must be one of lora|qlora',
    ])
  })

  it('a path the caller has no label for renders the wire path', () => {
    const [first] = explainFieldIssues(tooSmall(['body', 'gpuCount']), interpolating, () => null)
    expect(first).toContain('field=body.gpuCount')
  })

  it('details that are not an issue array render nothing', () => {
    const object = new ApiError({ code: 'auth.ACCOUNT_LOCKED', message: 'boom', status: 403, details: { unlockAt: 'later' } })
    expect(explainFieldIssues(object, interpolating)).toEqual([])
    expect(explainFieldIssues(api('core.INVALID_ARGUMENT', 400), interpolating)).toEqual([])
    expect(explainFieldIssues(new Error('boom'), interpolating)).toEqual([])
  })

  it('both locales print the field name and the number (real i18n instance)', async () => {
    const realT = i18n.t as unknown as TranslateFn
    for (const locale of ['zh', 'en'] as const) {
      await i18n.changeLanguage(locale)
      const labelOf = (path: string) => {
        const key = path === 'datasetRows' ? 'billing.estimate.datasetRowsLabel' : null
        return key ? i18n.t(key) : null
      }
      const [first] = explainFieldIssues(tooSmall(['datasetRows']), realT, labelOf)
      expect(first, locale).toContain('0')
      expect(first, locale).not.toBe('common.validation.fieldIssue')
      expect(first, locale).not.toContain('datasetRows')
      if (locale === 'zh') {
        expect(first).toContain('数据集行数')
        expect(first).toContain('必须大于')
      } else {
        expect(first).toContain('Dataset rows')
        expect(first).toContain('greater than')
      }
    }
    await i18n.changeLanguage('zh')
  })
})
