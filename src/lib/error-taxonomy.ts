import { ApiError, GatewayApiError, formatApiError, type TranslateFn } from '@/lib/api'

export type ErrorKind = 'quota' | 'cold-start' | 'rate-limit' | 'auth' | 'forbidden' | 'not-found' | 'validation' | 'unknown'

export type ErrorAction = 'focus-model-field' | 'focus-api-key' | 'select-org'

type ErrorScope = 'auth' | 'members' | 'models' | 'contracts' | 'invoices' | 'deployments' | 'projects' | 'training' | 'observability' | 'dedicatedProfiles' | 'eval'

type FieldHint = 'email' | 'password' | 'phone'

export type ExplainedError = {
  message: string
  kind: ErrorKind
  retryAfter?: number
  action?: ErrorAction
  field?: FieldHint
  debugCode?: string
}

export type ExplainOptions =
  | { scope: ErrorScope; t: TranslateFn; fallback?: string }
  | { scope?: undefined; t?: TranslateFn; fallback?: string }

type RawFields = { code: string; status: number | null; message: string; retryAfter: number | null; details: unknown }

function rawFields(e: unknown): RawFields {
  if (e instanceof ApiError || e instanceof GatewayApiError) {
    return {
      code: typeof e.code === 'string' ? e.code : '',
      status: e.status,
      message: e.message,
      retryAfter: typeof e.retryAfter === 'number' ? e.retryAfter : null,
      details: e instanceof ApiError ? e.details : undefined,
    }
  }
  const f = e as { code?: unknown; status?: unknown; message?: unknown; retryAfter?: unknown; details?: unknown } | null | undefined
  return {
    code: f && typeof f.code === 'string' ? f.code : '',
    status: f && typeof f.status === 'number' ? f.status : null,
    message: f && typeof f.message === 'string' ? f.message : '',
    retryAfter: f && typeof f.retryAfter === 'number' ? f.retryAfter : null,
    details: f?.details,
  }
}

function leafMatches(code: string, leaf: string): boolean {
  const c = code.toUpperCase()
  const l = leaf.toUpperCase()
  return c === l || c.endsWith(`.${l}`)
}

const SYNTHETIC_CODE = /^http\.\d+$/i

export function isUpstreamUnreachableCode(code: string): boolean {
  return leafMatches(code, 'UPSTREAM_MODEL_UNREACHABLE')
}

function nsMatches(code: string, ns: readonly string[]): boolean {
  if (SYNTHETIC_CODE.test(code)) return true
  const dot = code.indexOf('.')
  if (dot < 0) return true
  const head = code.slice(0, dot).toUpperCase()
  return ns.some((n) => n.toUpperCase() === head)
}

type KindRule = { codes: readonly string[]; kind: ErrorKind; action?: ErrorAction }

const KIND_RULES: readonly KindRule[] = [
  { codes: ['COLD_START_IN_PROGRESS', 'COLD_START'], kind: 'cold-start' },
  { codes: ['TOKEN_RATE_LIMITED', 'RATE_LIMITED', 'TOO_MANY', 'OTP_RATE_LIMITED', 'OTP_ATTEMPTS_EXCEEDED'], kind: 'rate-limit' },
  { codes: ['QUOTA_EXCEEDED', 'NO_CAPACITY'], kind: 'quota' },
  { codes: ['BALANCE_INSUFFICIENT'], kind: 'quota' },
  { codes: ['MODEL_FIELD_MISSING'], kind: 'validation', action: 'focus-model-field' },
  { codes: ['AUTH_MISSING'], kind: 'auth', action: 'focus-api-key' },
  { codes: ['org.missing'], kind: 'validation', action: 'select-org' },
  { codes: ['INVALID_CREDENTIALS', 'UNAUTHORIZED', 'UNAUTHENTICATED'], kind: 'auth' },
  { codes: ['OPERATOR_ONLY', 'NOT_OPERATOR'], kind: 'forbidden' },
  { codes: ['USER_NOT_FOUND', 'ORDER_NOT_FOUND', 'TRADE_NOT_FOUND', 'OBLIGATION_NOT_FOUND', 'RESERVATION_NOT_FOUND', 'DEPLOYMENT_NOT_FOUND', 'JOB_NOT_FOUND', 'PROJECT_NOT_FOUND', 'MODEL_NOT_FOUND', 'VERSION_NOT_FOUND', 'DEDICATED_PROFILE_NOT_FOUND'], kind: 'not-found' },
  {
    codes: [
      'INVALID_OTP',
      'OTP_EXPIRED',
      'INVALID_PHONE',
      'PHONE_TAKEN',
      'EMAIL_TAKEN',
      'INVALID_ARGUMENT',
      'VALIDATION',
      'INVALID_STATE_TRANSITION',
      'VERSION_NOT_AVAILABLE',
      'INVALID_BASE_VERSION',
      'ALREADY_EXISTS',
      'CONFLICT',
      'DEDICATED_PROFILE_CONFLICT',
      'INSUFFICIENT_CAPACITY',
      'INSUFFICIENT_VRAM',
      'GPU_TYPE_UNAVAILABLE',
      'ALREADY_MEMBER',
      'LAST_OWNER',
      'ORDER_INVALID_STATE',
      'PAYMENT_OVERPAYS_ORDER',
      'INVOICE_ALREADY_REQUESTED',
      'ALREADY_REQUESTED',
      'TRADE_NOT_CONFIRMED',
    ],
    kind: 'validation',
  },
]

function kindFromStatus(status: number | null): ErrorKind {
  if (status === 429) return 'rate-limit'
  if (status === 503) return 'cold-start'
  if (status === 401) return 'auth'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'not-found'
  if (status === 400 || status === 422) return 'validation'
  return 'unknown'
}

export function classifyCode(code: string): { kind: ErrorKind; action?: ErrorAction } {
  for (const r of KIND_RULES) {
    if (r.codes.some((leaf) => leafMatches(code, leaf))) return { kind: r.kind, action: r.action }
  }
  return { kind: 'unknown' }
}

const CODELESS_WORDING: readonly { match: RegExp; kind: ErrorKind; action?: ErrorAction }[] = [
  { match: /QUOTA|NO_CAPACITY/, kind: 'quota' },
]

function classifyFields(code: string, status: number | null, message: string): { kind: ErrorKind; action?: ErrorAction } {
  if (!code || SYNTHETIC_CODE.test(code)) {
    for (const w of CODELESS_WORDING) {
      if (w.match.test(message)) return { kind: w.kind, action: w.action }
    }
    return { kind: kindFromStatus(status) }
  }
  const hit = classifyCode(code)
  return hit.kind !== 'unknown' ? hit : { kind: kindFromStatus(status) }
}

type Copy = { key: string; opts?: Record<string, unknown>; field?: FieldHint }

type MessageRule = {
  codes?: readonly string[]
  orStatus?: readonly number[]
  statusAtLeast?: number
  copy: Copy | ((f: RawFields) => Copy)
}

const SCOPE_NS: Record<ErrorScope, readonly string[]> = {
  auth: ['auth', 'core'],
  members: ['org', 'core'],
  models: ['model-registry'],
  contracts: ['contract-settlement', 'contractSettlement'],
  invoices: ['invoicing'],
  deployments: ['deployment-lifecycle', 'contract-settlement', 'serving-dispatch', 'gpu-sourcing', 'gpu-sizing', 'admin-guard', 'billing'],
  projects: ['projects'],
  training: ['training-lifecycle', 'training-billing'],
  observability: ['observability'],
  dedicatedProfiles: ['gpu-sizing', 'admin-guard', 'core'],
  eval: ['eval', 'core'],
}

function rateLimitedCopy(f: RawFields): Copy {
  const retry = f.retryAfter
  if (typeof retry === 'number' && retry > 0) {
    const s = Math.ceil(retry)
    return { key: 'auth.errors.rateLimitedRetry', opts: { count: s } }
  }
  return { key: 'auth.errors.rateLimited' }
}

function accountLockedCopy(f: RawFields): Copy {
  const details =
    f.details && typeof f.details === 'object' ? (f.details as Record<string, unknown>) : {}
  const rawUnlockAt = typeof details.unlockAt === 'string' ? new Date(details.unlockAt) : null
  if (rawUnlockAt && !Number.isNaN(rawUnlockAt.getTime())) {
    const time = new Intl.DateTimeFormat(undefined, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(rawUnlockAt)
    return { key: 'auth.errors.accountLockedUntil', opts: { time } }
  }
  const bodySeconds = typeof details.retryAfterSeconds === 'number' ? details.retryAfterSeconds : null
  const seconds = f.retryAfter ?? bodySeconds
  if (typeof seconds === 'number' && seconds > 0) {
    return { key: 'auth.errors.accountLockedRetry', opts: { count: Math.ceil(seconds) } }
  }
  return { key: 'auth.errors.accountLocked' }
}

const AUTH_RULES: readonly MessageRule[] = [
  { codes: ['OTP_RATE_LIMITED', 'OTP_ATTEMPTS_EXCEEDED'], copy: rateLimitedCopy },
  { codes: ['INVALID_OTP', 'OTP_EXPIRED'], copy: { key: 'auth.errors.invalidCode' } },
  { codes: ['USER_NOT_FOUND'], copy: { key: 'auth.errors.phoneNotRegistered', field: 'phone' } },
  { codes: ['PHONE_TAKEN'], copy: { key: 'auth.errors.phoneTaken', field: 'phone' } },
  { codes: ['INVALID_PHONE'], copy: { key: 'auth.errors.invalidPhone', field: 'phone' } },
  { codes: ['SMS_PROVIDER_ERROR', 'SMS_NOT_CONFIGURED'], copy: { key: 'auth.errors.smsUnavailable' } },
  { codes: ['ACCOUNT_LOCKED'], copy: accountLockedCopy },
  { codes: ['REGISTRATION_CLOSED'], copy: { key: 'auth.errors.registrationClosed' } },
  { codes: ['RATE_LIMITED', 'TOO_MANY'], orStatus: [429], copy: rateLimitedCopy },
  {
    codes: ['INVALID_CREDENTIALS', 'UNAUTHORIZED', 'UNAUTHENTICATED'],
    orStatus: [401],
    copy: { key: 'auth.errors.invalidCredentials' },
  },
  {
    codes: ['ALREADY_EXISTS', 'CONFLICT'],
    orStatus: [409],
    copy: { key: 'auth.errors.alreadyExists', field: 'email' },
  },
  { codes: ['INVALID_ARGUMENT', 'VALIDATION'], orStatus: [400], copy: { key: 'auth.errors.checkEmailPassword' } },
  { orStatus: [422], copy: { key: 'auth.errors.checkDetails' } },
  { statusAtLeast: 500, copy: { key: 'auth.errors.serverError' } },
]

const SCOPE_RULES: Record<ErrorScope, readonly MessageRule[]> = {
  auth: AUTH_RULES,
  members: [
    { codes: ['INVALID_ARGUMENT'], copy: { key: 'members.errors.invalidUserId' } },
    { codes: ['ALREADY_MEMBER'], copy: { key: 'members.errors.alreadyMember' } },
    { codes: ['LAST_OWNER'], copy: { key: 'members.errors.lastOwner' } },
    { codes: ['USER_NOT_FOUND'], copy: { key: 'members.errors.userNotFound' } },
    { codes: ['NOT_A_MEMBER'], copy: (f) => ({ key: f.status === 403 ? 'members.errors.sessionNotInOrg' : 'members.errors.notAMember' }) },
  ],
  models: [
    { codes: ['MODEL_NOT_FOUND'], copy: { key: 'models.errors.modelNotFound' } },
    { codes: ['VERSION_NOT_FOUND'], copy: { key: 'models.errors.versionNotFound' } },
    { codes: ['VERSION_NOT_AVAILABLE'], copy: { key: 'models.errors.versionNotAvailable' } },
    { codes: ['INVALID_STATE_TRANSITION'], copy: { key: 'models.errors.invalidStateTransition' } },
    { codes: ['INVALID_BASE_VERSION'], copy: { key: 'models.errors.invalidBaseVersion' } },
  ],
  contracts: [
    { codes: ['ORDER_INVALID_STATE'], copy: { key: 'contracts.errors.invalidState' } },
    { codes: ['PAYMENT_OVERPAYS_ORDER'], copy: { key: 'contracts.errors.overpays' } },
    { codes: ['ORDER_NOT_FOUND'], copy: { key: 'contracts.errors.orderNotFound' } },
  ],
  invoices: [
    { codes: ['TRADE_NOT_FOUND'], copy: { key: 'invoices.errors.tradeNotFound' } },
    { codes: ['TRADE_NOT_CONFIRMED'], copy: { key: 'invoices.errors.tradeNotConfirmed' } },
    { codes: ['INVOICE_ALREADY_REQUESTED', 'ALREADY_REQUESTED'], copy: { key: 'invoices.errors.alreadyRequested' } },
  ],
  deployments: [
    { codes: ['DEPLOYMENT_NOT_FOUND'], copy: { key: 'deploymentDetail.notFound404' } },
    { codes: ['OPERATOR_ONLY', 'NOT_OPERATOR'], copy: { key: 'deployments.error.operatorOnly' } },
    { codes: ['INSUFFICIENT_CAPACITY'], copy: { key: 'deployments.error.insufficientCapacity' } },
    { codes: ['INSUFFICIENT_VRAM'], copy: { key: 'deployments.error.insufficientMemory' } },
    { codes: ['GPU_TYPE_UNAVAILABLE'], copy: { key: 'deployments.error.gpuTypeUnavailable' } },
    { codes: ['UPSTREAM_MODEL_UNREACHABLE'], copy: { key: 'deployments.error.upstreamUnreachable' } },
    { codes: ['RESERVED_NO_MEASUREMENT'], copy: { key: 'deployments.error.noMeasurement' } },
    { codes: ['BALANCE_NOT_FOUND'], copy: { key: 'deployments.error.balanceNotFound' } },
    { codes: ['BALANCE_INSUFFICIENT'], copy: { key: 'deployments.error.balanceInsufficient' } },
    { codes: ['DEPLOYMENT_FAILED'], copy: { key: 'deploymentDetail.timeline.deploymentFailed' } },
    {
      codes: ['PROVISIONING_FAILED'],
      copy: (f) => ({
        key: /shelf/i.test(f.message) ? 'deployments.error.shelfRequiredFailed' : 'deploymentDetail.timeline.provisioningFailed',
      }),
    },
    {
      codes: ['RUNTIME_LOAD_FAILED', 'LOAD_FAILED'],
      copy: (f) => ({
        key: /shelf/i.test(f.message) ? 'deployments.error.shelfBlobSeedMissing' : 'deploymentDetail.timeline.runtimeLoadFailed',
      }),
    },
    { codes: ['NO_CAPACITY'], copy: { key: 'deployments.error.noCapacity' } },
    { codes: ['PROVIDER_UNAVAILABLE'], copy: { key: 'deployments.error.providerUnavailable' } },
    { codes: ['INSUFFICIENT_BALANCE'], copy: { key: 'deployments.error.balanceInsufficient' } },
  ],
  projects: [
    { codes: ['PROJECT_NOT_FOUND'], copy: { key: 'projects.detail.notFound' } },
  ],
  training: [
    { codes: ['JOB_NOT_FOUND'], copy: { key: 'trainingDetail.notFoundTitle' } },
    { codes: ['NON_RECOVERABLE_FAILURE'], copy: { key: 'trainingDetail.oomNonRecoverable' } },
    { codes: ['RESUME_LIMIT_EXCEEDED'], copy: { key: 'trainingDetail.resumeLimitReached' } },
    { codes: ['INVALID_STATE_TRANSITION'], copy: { key: 'trainingDetail.staleState' } },
    { codes: ['CHECKPOINT_NOT_FOUND'], copy: { key: 'trainingDetail.noCheckpoint' } },
    { codes: ['BASE_MODEL_OUT_OF_SCOPE'], copy: { key: 'training.errors.baseOutOfScope' } },
    { codes: ['QUOTE_UNAVAILABLE'], copy: { key: 'training.price.quoteUnavailable' } },
    { codes: ['DATASET_INVALID'], copy: { key: 'training.price.quoteDatasetInvalid' } },
    { codes: ['NO_MACHINE'], copy: { key: 'training.price.quoteNoMachine' } },
    { codes: ['SIZING_ENTRY_NOT_FOUND'], copy: { key: 'training.price.quoteSizingMissing' } },
  ],
  observability: [
    { codes: ['DEPLOYMENT_NOT_FOUND'], copy: { key: 'deploymentDetail.notFound404' } },
    { codes: ['JOB_NOT_FOUND'], copy: { key: 'trainingDetail.notFoundTitle' } },
  ],
  dedicatedProfiles: [
    { codes: ['DEDICATED_PROFILE_CONFLICT'], copy: { key: 'adminDedicatedProfiles.errors.conflict' } },
    { codes: ['DEDICATED_PROFILE_NOT_FOUND'], copy: { key: 'adminDedicatedProfiles.errors.notFound' } },
    { codes: ['NOT_OPERATOR'], copy: { key: 'adminDedicatedProfiles.errors.notOperator' } },
    { codes: ['INVALID_ARGUMENT'], copy: { key: 'adminDedicatedProfiles.errors.invalidInput' } },
  ],
  eval: [
    { codes: ['QUOTE_UNAVAILABLE'], copy: { key: 'eval.submit.quoteUnavailableReason' } },
    { codes: ['DATASET_UNAVAILABLE'], copy: { key: 'eval.submit.quoteDatasetReason' } },
    { codes: ['EMPTY_DATASET'], copy: { key: 'eval.submit.quoteDatasetReason' } },
    { codes: ['INVALID_ARGUMENT'], copy: { key: 'eval.submit.quoteInvalidReason' } },
  ],
}

function ruleMatches(rule: MessageRule, f: RawFields): boolean {
  if (rule.codes && rule.codes.some((leaf) => leafMatches(f.code, leaf))) return true
  if (rule.orStatus && f.status !== null && rule.orStatus.includes(f.status)) return true
  return rule.statusAtLeast !== undefined && f.status !== null && f.status >= rule.statusAtLeast
}

function tr(t: TranslateFn | undefined, key: string, fallback: string, opts?: Record<string, unknown>): string {
  if (!t) return fallback
  const v = t(key, opts)
  return v && v !== key ? v : fallback
}

function isNetworkError(e: unknown): boolean {
  if (typeof DOMException !== 'undefined' && e instanceof DOMException) return e.name === 'NetworkError'
  return e instanceof TypeError
}

export function explainError(e: unknown, opts: ExplainOptions = {}): ExplainedError {
  const { fallback = '', t, scope } = opts
  const f = rawFields(e)
  const { kind, action } = classifyFields(f.code, f.status, f.message)
  const typed = e instanceof ApiError || e instanceof GatewayApiError
  const base: ExplainedError = { message: '', kind, ...(action ? { action } : {}) }
  if (typeof f.retryAfter === 'number' && f.retryAfter > 0) base.retryAfter = f.retryAfter

  if (scope === 'auth') {
    const debugCode = typed && f.code ? `${f.code}: ${f.message}` : undefined
    const withDebug = (x: ExplainedError): ExplainedError => (debugCode ? { ...x, debugCode } : x)
    if (typed) {
      const rule = nsMatches(f.code, SCOPE_NS.auth) ? AUTH_RULES.find((r) => ruleMatches(r, f)) : undefined
      if (!rule) return withDebug({ ...base, message: fallback })
      const copy = typeof rule.copy === 'function' ? rule.copy(f) : rule.copy
      return withDebug({
        ...base,
        message: tr(t, copy.key, fallback, copy.opts),
        ...(copy.field ? { field: copy.field } : {}),
      })
    }
    if (e instanceof Error) {
      if (isNetworkError(e)) {
        return {
          ...base,
          message: tr(t, 'auth.errors.networkError', fallback),
          debugCode: e.message,
        }
      }
      return { ...base, message: e.message || fallback }
    }
    return { ...base, message: fallback }
  }

  if (typed && scope && nsMatches(f.code, SCOPE_NS[scope])) {
    const rule = SCOPE_RULES[scope].find((r) => ruleMatches(r, f))
    if (rule) {
      const copy = typeof rule.copy === 'function' ? rule.copy(f) : rule.copy
      return { ...base, message: tr(t, copy.key, fallback, copy.opts), ...(copy.field ? { field: copy.field } : {}) }
    }
  }
  if (typed && !f.code) return { ...base, message: f.message || fallback }
  return { ...base, message: formatApiError(e, fallback) }
}

function storedErrorScope(code: string): ErrorScope | undefined {
  if (SYNTHETIC_CODE.test(code)) return undefined
  const dot = code.indexOf('.')
  if (dot < 0) return undefined
  const head = code.slice(0, dot).toUpperCase()
  const candidates = (Object.keys(SCOPE_NS) as ErrorScope[]).filter((scope) =>
    SCOPE_NS[scope].some((namespace) => namespace.toUpperCase() === head),
  )
  if (candidates.length === 0) return undefined
  return (
    candidates.find((scope) =>
      SCOPE_RULES[scope].some((rule) => rule.codes?.some((leaf) => leafMatches(code, leaf))),
    ) ?? candidates[0]
  )
}

export function explainStoredError(
  code: string | null | undefined,
  t: TranslateFn | undefined,
  fallback: string,
): string {
  const normalized = code?.trim()
  if (!normalized) return fallback
  const scope = storedErrorScope(normalized)
  if (!scope) return fallback
  const rule = SCOPE_RULES[scope].find((candidate) =>
    candidate.codes?.some((leaf) => leafMatches(normalized, leaf)),
  )
  if (!rule) return fallback
  const copy = typeof rule.copy === 'function' ? rule.copy({ code: normalized, status: null, message: '', retryAfter: null, details: undefined }) : rule.copy
  return tr(t, copy.key, fallback, copy.opts)
}

const EVAL_RUN_ERROR_KEYS: readonly { codes: readonly string[]; key: string }[] = [
  { codes: ['EVAL_OUTPUT_TRUNCATED'], key: 'eval.runErrors.EVAL_OUTPUT_TRUNCATED' },
  { codes: ['RECOVERY_EXHAUSTED'], key: 'eval.runErrors.RECOVERY_EXHAUSTED' },
  { codes: ['NO_CAPACITY'], key: 'eval.runErrors.NO_CAPACITY' },
  { codes: ['EVAL_EXECUTION_FAILED'], key: 'eval.runErrors.EVAL_EXECUTION_FAILED' },
  { codes: ['DATASET_UNAVAILABLE'], key: 'eval.runErrors.DATASET_UNAVAILABLE' },
]

export function explainQuoteError(e: unknown, scope: ErrorScope, t: TranslateFn, fallbackKey: string): string {
  const message = explainError(e, { scope, t, fallback: '' }).message
  if (!message || message === formatApiError(e, '') || /failed to fetch|networkerror|load failed/i.test(message)) {
    const v = t(fallbackKey)
    return v && v !== fallbackKey ? v : fallbackKey
  }
  return message
}

export function explainEvalRunError(code: string | null | undefined, t: TranslateFn | undefined, fallback: string): string {
  if (!code) return tr(t, 'eval.runErrors.UNCODED_FAILURE', fallback)
  const rule = EVAL_RUN_ERROR_KEYS.find((r) => r.codes.some((leaf) => leafMatches(code, leaf)))
  return rule ? tr(t, rule.key, fallback) : tr(t, 'eval.runErrors.UNKNOWN_FAILURE', fallback)
}

function issueRuleCopy(issue: Record<string, unknown>, t: TranslateFn | undefined): string {
  const wire = typeof issue.message === 'string' ? issue.message : ''
  const code = typeof issue.code === 'string' ? issue.code : ''
  if (code === 'too_small' || code === 'too_big') {
    const small = code === 'too_small'
    const bound = small ? issue.minimum : issue.maximum
    const inclusive = issue.inclusive === true
    const key = small
      ? inclusive ? 'common.validation.atLeast' : 'common.validation.greaterThan'
      : inclusive ? 'common.validation.atMost' : 'common.validation.lessThan'
    if (typeof bound === 'number') return tr(t, key, wire, small ? { min: bound } : { max: bound })
  }
  return wire
}

export function explainFieldIssues(
  e: unknown,
  t: TranslateFn | undefined,
  labelOf?: (path: string) => string | null,
): string[] {
  const details = rawFields(e).details
  if (!Array.isArray(details)) return []
  const out: string[] = []
  for (const item of details) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const issue = item as Record<string, unknown>
    const rule = issueRuleCopy(issue, t)
    if (!rule) continue
    const path = Array.isArray(issue.path)
      ? issue.path.filter((p): p is string => typeof p === 'string' && p.length > 0).join('.')
      : ''
    if (!path) {
      out.push(rule)
      continue
    }
    const field = (labelOf ? labelOf(path) : null) ?? path
    out.push(tr(t, 'common.validation.fieldIssue', `${field} ${rule}`, { field, rule }))
  }
  return out
}
