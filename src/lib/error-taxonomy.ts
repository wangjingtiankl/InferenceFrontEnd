// error-taxonomy — ONE home for "what does this error mean and what do we
// show/do", for any ApiError | GatewayApiError | unknown. Folds the five
// humanize* tables (Login/Register/PhoneAuthForm, Contracts, OrgMembers,
// useInvoiceRequest) and the behavioral code sniffers (Playground,
// useInferenceRunner, useJobActions) into two entry points:
//
//   classifyCode(code)          → { kind, action? }        (code only, no error object needed)
//   explainError(e, opts)       → { message, kind, retryAfter?, action?, field?, debugCode? }
//
// Matching contract: rules match on `code` ONLY — exact leaf, optionally
// namespaced (`domain.LEAF`, compared case-insensitively at the '.' boundary).
// Never on rendered/translated strings, never by bare substring: a leaf cannot
// match inside a longer leaf of another family (`SUBTRADE_NOT_FOUND` is not
// `TRADE_NOT_FOUND`). Message rules are additionally scoped by family AND
// namespace (real wire shapes: auth.*, org.*, pool.*, contractSettlement.*,
// invoicing.*, api-gateway.*, training-lifecycle.*, core.*), so
// `auth.USER_NOT_FOUND` and `org.USER_NOT_FOUND` each resolve to their own
// family's copy — the scope picks the family, the namespace guards it.
// `http.<status>` is not a wire code: it's the transport's synthetic fallback
// for raw-text/unrecognized bodies (api.ts classifyErrorBody). Such errors
// carry NO wire code and match codeless — raw-message wording first, then the
// status rows — exactly like a rejection with no code at all.
import { ApiError, GatewayApiError, formatApiError, type TranslateFn } from '@/lib/api'

/** Exactly what callers branch on today: runner (rate-limit/cold-start), job hints (quota/dead-link), auth copy, missing-field recovery, unknown. */
export type ErrorKind = 'quota' | 'cold-start' | 'rate-limit' | 'auth' | 'forbidden' | 'not-found' | 'validation' | 'unknown'

/** Behavioral recoveries callers act on (Playground field focus/select-org). The training dead-hub-base hint keys on `isUpstreamUnreachableCode(errCode)`, not an action. */
export type ErrorAction = 'focus-model-field' | 'focus-api-key' | 'select-org'

/** Message family — which page's copy table applies. Classification is family-agnostic. */
export type ErrorScope = 'auth' | 'members' | 'contracts' | 'invoices' | 'deployments' | 'training'

export type FieldHint = 'email' | 'password' | 'phone'

export type ExplainedError = {
  /** What we show — family copy when a rule maps, else formatApiError semantics (auth: the site fallback). */
  message: string
  kind: ErrorKind
  /** Wire Retry-After seconds when present and positive. */
  retryAfter?: number
  action?: ErrorAction
  /** Auth forms highlight the offending field. */
  field?: FieldHint
  /** Raw `code: message` for <details> debug — never the primary UI. */
  debugCode?: string
}

/** Per-site fallback copy (formatApiError contract — each site passes its own literal). */
export type ExplainOptions =
  /** Scoped copy needs a translator — the locales own the wording. */
  | { scope: ErrorScope; t: TranslateFn; fallback?: string }
  /** No scope → no copy table; the message is the caller's own rendering. */
  | { scope?: undefined; t?: TranslateFn; fallback?: string }

// ── raw fields ──────────────────────────────────────────────────────────────
// Read before any formatting/translation touches them. Typed errors carry the
// fields directly; non-object rejections contribute none (duck-typing keeps
// pre-classified raw failures usable, mirroring useJobActions' JobFailure).
type RawFields = { code: string; status: number | null; message: string; retryAfter: number | null; details: unknown }

function rawFields(e: unknown): RawFields {
  if (e instanceof ApiError || e instanceof GatewayApiError) {
    return {
      // classifyErrorBody spreads flat bodies unchecked — `code` can be any
      // JSON value at runtime; a non-string is a codeless error, never a crash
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

// ── code matching ───────────────────────────────────────────────────────────
// A wire code is `[namespace.]LEAF` — match the leaf exactly (case-insensitive)
// at a '.' boundary. No substring matching: `hub.POWER_USER_NOT_FOUND` and
// `x.SUBTRADE_NOT_FOUND` match no `USER_NOT_FOUND` / `TRADE_NOT_FOUND` rule.
function leafMatches(code: string, leaf: string): boolean {
  const c = code.toUpperCase()
  const l = leaf.toUpperCase()
  return c === l || c.endsWith(`.${l}`)
}

// Transport-minted fallback code (`http.<status}`) — the wire sent NO code
// (classifyErrorBody's raw-text/unrecognized branch). Not a wire code: never
// matched by code rules, no namespace to guard.
const SYNTHETIC_CODE = /^http\.\d+$/i

/** True for the ADR-0045 dead-upstream-link failure code — surfaces that render
 *  a raw failure record (deployment timeline) use the remediation copy instead
 *  of `code: cause`. Same leaf contract as the message rules above. */
export function isUpstreamUnreachableCode(code: string): boolean {
  return leafMatches(code, 'UPSTREAM_MODEL_UNREACHABLE')
}

// Namespace guard for message rules: a namespaced code must carry the family's
// namespace; a bare leaf defers family disambiguation to the caller's scope —
// as does a synthetic transport code (it carries no wire namespace at all).
function nsMatches(code: string, ns: readonly string[]): boolean {
  if (SYNTHETIC_CODE.test(code)) return true
  const dot = code.indexOf('.')
  if (dot < 0) return true
  const head = code.slice(0, dot).toUpperCase()
  return ns.some((n) => n.toUpperCase() === head)
}

// ── classification (family-agnostic) ────────────────────────────────────────
type KindRule = { codes: readonly string[]; kind: ErrorKind; action?: ErrorAction }

const KIND_RULES: readonly KindRule[] = [
  // gateway inference — frontend-contract §4.3
  { codes: ['COLD_START_IN_PROGRESS', 'COLD_START'], kind: 'cold-start' },
  { codes: ['TOKEN_RATE_LIMITED', 'RATE_LIMITED', 'TOO_MANY', 'OTP_RATE_LIMITED', 'OTP_ATTEMPTS_EXCEEDED'], kind: 'rate-limit' },
  { codes: ['QUOTA_EXCEEDED', 'NO_CAPACITY'], kind: 'quota' },
  // The prepaid balance is the spending cap: a purchase that the wallet cannot
  // cover is a consumption gate, not a defect (the balance is topped up, then
  // the purchase is retried).
  { codes: ['BALANCE_INSUFFICIENT'], kind: 'quota' },
  // actionable request-shape / precondition failures
  { codes: ['MODEL_FIELD_MISSING'], kind: 'validation', action: 'focus-model-field' },
  { codes: ['AUTH_MISSING'], kind: 'auth', action: 'focus-api-key' },
  { codes: ['org.missing'], kind: 'validation', action: 'select-org' },
  // auth
  { codes: ['INVALID_CREDENTIALS', 'UNAUTHORIZED', 'UNAUTHENTICATED'], kind: 'auth' },
  // not-found
  // NOTE: `NOT_A_MEMBER` is deliberately NOT in this bucket. One wire leaf,
  // two different facts, and only the STATUS tells them apart:
  //   403 org.NOT_A_MEMBER — the org-guard's membership gate: the CALLER's
  //     session does not belong to the claimed org (fail-closed, an unknown
  //     orgId included) → kind 'forbidden';
  //   404 org.NOT_A_MEMBER — module-org's row check: the TARGET user is not
  //     in the org → kind 'not-found' (the status row below).
  // The code alone cannot decide, so the leaf rides the status rows.
  { codes: ['USER_NOT_FOUND', 'ORDER_NOT_FOUND', 'TRADE_NOT_FOUND', 'OBLIGATION_NOT_FOUND', 'RESERVATION_NOT_FOUND', 'DEPLOYMENT_NOT_FOUND', 'JOB_NOT_FOUND'], kind: 'not-found' },
  // validation — bad input or bad state
  {
    codes: [
      'INVALID_OTP',
      'OTP_EXPIRED',
      'INVALID_PHONE',
      'PHONE_TAKEN',
      'EMAIL_TAKEN',
      'INVALID_ARGUMENT',
      'VALIDATION',
      'ALREADY_EXISTS',
      'CONFLICT',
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

// Status fallback when no code rule matches (unmapped codes only).
function kindFromStatus(status: number | null): ErrorKind {
  if (status === 429) return 'rate-limit'
  if (status === 503) return 'cold-start'
  if (status === 401) return 'auth'
  // 403 is the org-guard's / the permission gates' answer — the caller is
  // known, the request is simply not allowed (a session that does not belong
  // to the claimed org, an operator-only route, a scope the key does not
  // admit). It is NOT a missing resource.
  if (status === 403) return 'forbidden'
  if (status === 404) return 'not-found'
  if (status === 400 || status === 422) return 'validation'
  return 'unknown'
}

/** Code-only classification — `{ kind: 'unknown' }` iff no rule matched. */
export function classifyCode(code: string): { kind: ErrorKind; action?: ErrorAction } {
  for (const r of KIND_RULES) {
    if (r.codes.some((leaf) => leafMatches(code, leaf))) return { kind: r.kind, action: r.action }
  }
  return { kind: 'unknown' }
}

// Codeless fallback — pinned by useJobActions.test.tsx (ife-1): upstream
// failures can arrive as plain errors whose only signal is the raw wire
// message wording ("NO_CAPACITY for this gpuType"). Applied ONLY when the
// error carries no WIRE code — none at all, or a synthetic `http.<status>`
// transport fallback. Real wire codes stay exact/prefix-matched only, and the
// raw wire message (never the rendered/translated display) is what's read.
const CODELESS_WORDING: readonly { match: RegExp; kind: ErrorKind; action?: ErrorAction }[] = [
  { match: /QUOTA|NO_CAPACITY/, kind: 'quota' },
]

function classifyFields(code: string, status: number | null, message: string): { kind: ErrorKind; action?: ErrorAction } {
  // No wire code (empty or synthetic `http.<status>` — the transport's
  // fallback where the wire sent none): raw-message wording first, then the
  // status rows. Real wire codes are decided by exact/prefix rules alone —
  // wording never runs beside a code.
  if (!code || SYNTHETIC_CODE.test(code)) {
    for (const w of CODELESS_WORDING) {
      if (w.match.test(message)) return { kind: w.kind, action: w.action }
    }
    return { kind: kindFromStatus(status) }
  }
  const hit = classifyCode(code)
  return hit.kind !== 'unknown' ? hit : { kind: kindFromStatus(status) }
}

// ── message rules (family-scoped copy; existing locale keys only) ───────────
type Copy = { key: string; opts?: Record<string, unknown>; field?: FieldHint }

type MessageRule = {
  codes?: readonly string[]
  orStatus?: readonly number[]
  statusAtLeast?: number
  copy: Copy | ((f: RawFields) => Copy)
}

const SCOPE_NS: Record<ErrorScope, readonly string[]> = {
  auth: ['auth', 'core'], // core.INVALID_ARGUMENT is the shared Zod shape
  members: ['org'],
  // The backend's settlement domain is hyphenated (`contract-settlement.*`,
  // src/modules/contract-settlement/errors.ts) — the camelCase form is the
  // legacy mock dialect and is kept accepted so an old mock answer still maps.
  contracts: ['contract-settlement', 'contractSettlement'],
  invoices: ['invoicing'],
  // A purchase is paid out of the prepaid balance, so the settlement domain
  // answers on the deploy path too (BALANCE_INSUFFICIENT / BALANCE_NOT_FOUND).
  deployments: ['deployment-lifecycle', 'contract-settlement'],
  training: ['training-lifecycle'],
}

// Rate-limited copy interpolates the retry seconds (auth.errors.rateLimitedRetry).
// i18next v23 pluralization: the locale carries `rateLimitedRetry_one` /
// `rateLimitedRetry_other` and picks the variant from `count` — the legacy
// `plural` option (a hand-glued "s") is what made the Chinese read "5 秒s后重试".
function rateLimitedCopy(f: RawFields): Copy {
  const retry = f.retryAfter
  if (typeof retry === 'number' && retry > 0) {
    const s = Math.ceil(retry)
    return { key: 'auth.errors.rateLimitedRetry', opts: { count: s } }
  }
  return { key: 'auth.errors.rateLimited' }
}

// gh #291: a locked phone answers 423 auth.ACCOUNT_LOCKED with Retry-After
// and details.unlockAt / details.retryAfterSeconds carrying the same wait.
// Prefer the absolute expiry (the window can be up to 24h); fall back to the
// header seconds, then to copy that states the fact without a time.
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

// Auth rows: phone-OTP codes first (an
// INVALID_OTP is a 401, INVALID_PHONE a 400 — the copy must talk about the
// code/phone, not email+password), then the generic status branches.
const AUTH_RULES: readonly MessageRule[] = [
  { codes: ['OTP_RATE_LIMITED', 'OTP_ATTEMPTS_EXCEEDED'], copy: rateLimitedCopy },
  { codes: ['INVALID_OTP', 'OTP_EXPIRED'], copy: { key: 'auth.errors.invalidCode' } },
  { codes: ['USER_NOT_FOUND'], copy: { key: 'auth.errors.phoneNotRegistered', field: 'phone' } },
  { codes: ['PHONE_TAKEN'], copy: { key: 'auth.errors.phoneTaken', field: 'phone' } },
  { codes: ['INVALID_PHONE'], copy: { key: 'auth.errors.invalidPhone', field: 'phone' } },
  { codes: ['SMS_PROVIDER_ERROR', 'SMS_NOT_CONFIGURED'], copy: { key: 'auth.errors.smsUnavailable' } },
  { codes: ['ACCOUNT_LOCKED'], copy: accountLockedCopy },
  // 注册闸门关闭（后端 AUTH_REGISTRATION_OPEN=false → 403 auth.REGISTRATION_CLOSED）：
  // 控制台那面若还没切到「注册关闭」，提交时也会撞到这个码 —— 说成人话，别把后端
  // 的英文 message 直接印在表单上。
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
    { codes: ['ALREADY_MEMBER'], copy: { key: 'members.errors.alreadyMember' } },
    { codes: ['LAST_OWNER'], copy: { key: 'members.errors.lastOwner' } },
    { codes: ['USER_NOT_FOUND'], copy: { key: 'members.errors.userNotFound' } },
    // ONE leaf, TWO facts — the status separates them (the kind does too:
    // 403 → 'forbidden', 404 → 'not-found'):
    //   403 → the org-guard's membership gate: YOUR session does not belong
    //          to this organization (a stale or foreign session);
    //   404 → module-org's row check: THAT user is not in the organization.
    // The 403 copy names the caller, the 404 copy names the target — one
    // subject each, because the old single copy reversed the 403's subject.
    { codes: ['NOT_A_MEMBER'], copy: (f) => ({ key: f.status === 403 ? 'members.errors.sessionNotInOrg' : 'members.errors.notAMember' }) },
  ],
  contracts: [
    { codes: ['ORDER_INVALID_STATE'], copy: { key: 'contracts.errors.invalidState' } },
    { codes: ['PAYMENT_OVERPAYS_ORDER'], copy: { key: 'contracts.errors.overpays' } },
    { codes: ['ORDER_NOT_FOUND'], copy: { key: 'contracts.errors.orderNotFound' } },
  ],
  invoices: [
    { codes: ['TRADE_NOT_FOUND'], copy: { key: 'invoices.errors.tradeNotFound' } },
    { codes: ['TRADE_NOT_CONFIRMED'], copy: { key: 'invoices.errors.tradeNotConfirmed' } },
    // real wire leaf is INVOICE_ALREADY_REQUESTED (invoicing.*); ALREADY_REQUESTED kept as the short form
    { codes: ['INVOICE_ALREADY_REQUESTED', 'ALREADY_REQUESTED'], copy: { key: 'invoices.errors.alreadyRequested' } },
  ],
  deployments: [
    // A deployment that is gone (deleted, or never existed under this org) has
    // no retry and no remediation beyond going back to the list — the copy says
    // "not found" in words instead of leaking the wire leaf.
    { codes: ['DEPLOYMENT_NOT_FOUND'], copy: { key: 'deploymentDetail.notFound404' } },
    // ADR-0041: metered creates are operator-roster-gated; the console hides
    // the option via GET /deployments/metered-eligibility, so this copy only
    // surfaces for stale sessions (roster changed mid-flight) — no retry.
    { codes: ['OPERATOR_ONLY'], copy: { key: 'deployments.error.operatorOnly' } },
    // ADR-0045: weights live on ModelScope — a deleted/unreachable upstream
    // repo is terminal and user-fixable (fix the repo or re-import), so the
    // copy names the remediation instead of a retry.
    { codes: ['UPSTREAM_MODEL_UNREACHABLE'], copy: { key: 'deployments.error.upstreamUnreachable' } },
    // ADR-0052 #56: a renewal re-reads the basis on the endpoint's OWN slice,
    // and a slice with no current measurement has no figure to renew a
    // promise on. The refusal is not a fault and not a retry — the endpoint
    // keeps serving until its window ends, and the alternatives that ARE
    // sellable ride the refusal body.
    { codes: ['RESERVED_NO_MEASUREMENT'], copy: { key: 'deployments.error.noMeasurement' } },
    // ADR-0069/0070: the platform sells dedicated endpoints for models up to
    // 40B parameters; the class above is served through the licence/delivery
    // line (a contract order, not a package price). A bigger model is a
    // PRODUCT boundary, not a fault and not a retry — the copy names both
    // ways out.
    { codes: ['RESERVED_MODEL_OUT_OF_SCOPE'], copy: { key: 'deployments.error.modelOutOfScope' } },
    // The purchase is paid out of the prepaid balance: the settlement domain
    // refuses it when the org has no balance row at all (404) or when the
    // balance cannot cover the tier price (409). Both are answered in words —
    // the remedy is the same (top up), and the wire leaf stays in the debug
    // line, never in the headline.
    { codes: ['BALANCE_NOT_FOUND'], copy: { key: 'deployments.error.balanceNotFound' } },
    { codes: ['BALANCE_INSUFFICIENT'], copy: { key: 'deployments.error.balanceInsufficient' } },
  ],
  training: [
    // A job that is gone (deleted, or never existed under this org) has no
    // retry and no remediation beyond going back to the list — the copy says
    // "not found" in words instead of leaking the wire leaf.
    { codes: ['JOB_NOT_FOUND'], copy: { key: 'trainingDetail.notFoundTitle' } },
    // POST /training/jobs/{jobId}/resume answers with a VERDICT, and the four
    // are different facts with different remedies (openapi §/training/resume):
    //   409 NON_RECOVERABLE_FAILURE — the failure was OOM-class; no resume will
    //         ever fit, the job is over (the copy the disabled-state promise
    //         used to guess at, now read off the wire);
    //   409 RESUME_LIMIT_EXCEEDED — the budget the page shows as
    //         `resume.count`/`resume.limit` is spent;
    //   409 INVALID_STATE_TRANSITION — the job is not `failed` right now (someone
    //         else moved it since this view rendered);
    //   404 CHECKPOINT_NOT_FOUND — there is no saved checkpoint to come back to.
    // Stamping one blanket "not enough resources" suffix on every resume
    // failure (the old behavior) told the user the wrong fact in three of four.
    { codes: ['NON_RECOVERABLE_FAILURE'], copy: { key: 'trainingDetail.oomNonRecoverable' } },
    { codes: ['RESUME_LIMIT_EXCEEDED'], copy: { key: 'trainingDetail.resumeLimitReached' } },
    { codes: ['INVALID_STATE_TRANSITION'], copy: { key: 'trainingDetail.staleState' } },
    { codes: ['CHECKPOINT_NOT_FOUND'], copy: { key: 'trainingDetail.noCheckpoint' } },
    // QUOTA_EXCEEDED/NO_CAPACITY (429 with a Retry-After) deliberately has no
    // copy row: `kind` already resolves to 'quota', and the quota panel
    // (JobErrorHint) is where that fact is stated — the message stays the raw
    // rendering rather than a second, looser sentence about the same ceiling.
  ],
}

function ruleMatches(rule: MessageRule, f: RawFields): boolean {
  if (rule.codes && rule.codes.some((leaf) => leafMatches(f.code, leaf))) return true
  if (rule.orStatus && f.status !== null && rule.orStatus.includes(f.status)) return true
  return rule.statusAtLeast !== undefined && f.status !== null && f.status >= rule.statusAtLeast
}

// translate — the locales are the only place the wording lives. i18next
// returns the key itself when a key is missing, so a missing key (or no
// translator at all) degrades to the caller's own fallback copy.
function tr(t: TranslateFn | undefined, key: string, fallback: string, opts?: Record<string, unknown>): string {
  if (!t) return fallback
  const v = t(key, opts)
  return v && v !== key ? v : fallback
}

// Browser fetch failures are codeless — matched structurally (TypeError:
// Chrome/Safari/undici; DOMException NetworkError: Firefox), never on message text.
function isNetworkError(e: unknown): boolean {
  if (typeof DOMException !== 'undefined' && e instanceof DOMException) return e.name === 'NetworkError'
  return e instanceof TypeError
}

/**
 * THE error explainer: message (family copy or formatApiError rendering),
 * kind, retryAfter, and the recovery action for any thrown value.
 * - `scope` selects the copy family (members.USER… vs auth.USER…); without it
 *   the message is formatApiError's rendering.
 * - auth keeps its form contract: mapped copy or the site fallback (wire
 *   messages never become primary auth UI), `field` hint, `debugCode` details.
 */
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
      // same namespace guard as every other scope — `org.USER_NOT_FOUND` must
      // not resolve as the auth phone copy (bare/synthetic codes defer to the
      // caller's scope)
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
  // A malformed wire code (non-string, normalized away in rawFields) leaves
  // nothing to prefix — show the raw message, never formatApiError's `null: …`.
  if (typed && !f.code) return { ...base, message: f.message || fallback }
  return { ...base, message: formatApiError(e, fallback) }
}
