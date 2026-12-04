---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0102-error-meaning-and-remediation-taxonomy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a32a8bcf668ea0f0495d52f724be3cd39d661c43ff39dafe7ee9ef0ac01cd614
---

# Frontend ADR-0102: Error meaning and remediation taxonomy

## Context

Many pages must interpret control-plane, gateway, synthetic, and malformed errors consistently without leaking wire codes or asserting facts the backend did not provide.

## Decision

Match exact code leaves with namespace and status disambiguation; use status only for unmapped codes; reserve message heuristics for genuinely codeless failures; require caller-provided translation for scoped copy; preserve legacy compatibility; and give each terminal or actionable failure copy that names its real remedy.

## Consequences

org.NOT_A_MEMBER and USER_NOT_FOUND resolve by the correct subject and status, resume errors do not become false OOM claims, codeless quota/upstream failures remain usable, and malformed inputs degrade safely.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/error-taxonomy.test.ts:20`, `src/lib/error-taxonomy.test.ts:21`, `src/lib/error-taxonomy.test.ts:23`, `src/lib/error-taxonomy.test.ts:56`, `src/lib/error-taxonomy.test.ts:89`, `src/lib/error-taxonomy.test.ts:90`, `src/lib/error-taxonomy.test.ts:92`, `src/lib/error-taxonomy.test.ts:93`, `src/lib/error-taxonomy.test.ts:108`, `src/lib/error-taxonomy.test.ts:109`, `src/lib/error-taxonomy.test.ts:136`, `src/lib/error-taxonomy.test.ts:137`, `src/lib/error-taxonomy.test.ts:141`, `src/lib/error-taxonomy.test.ts:145`, `src/lib/error-taxonomy.test.ts:146`, `src/lib/error-taxonomy.test.ts:160`, `src/lib/error-taxonomy.test.ts:161`, `src/lib/error-taxonomy.test.ts:162`, `src/lib/error-taxonomy.test.ts:184`, `src/lib/error-taxonomy.test.ts:206`, `src/lib/error-taxonomy.test.ts:207`, `src/lib/error-taxonomy.test.ts:208`, `src/lib/error-taxonomy.test.ts:209`, `src/lib/error-taxonomy.test.ts:217`, `src/lib/error-taxonomy.test.ts:218`, `src/lib/error-taxonomy.test.ts:221`, `src/lib/error-taxonomy.test.ts:222`, `src/lib/error-taxonomy.test.ts:231`, `src/lib/error-taxonomy.test.ts:232`, `src/lib/error-taxonomy.test.ts:233`, `src/lib/error-taxonomy.test.ts:234`, `src/lib/error-taxonomy.test.ts:242`, `src/lib/error-taxonomy.test.ts:243`, `src/lib/error-taxonomy.test.ts:244`, `src/lib/error-taxonomy.test.ts:252`, `src/lib/error-taxonomy.test.ts:253`, `src/lib/error-taxonomy.test.ts:257`, `src/lib/error-taxonomy.test.ts:258`, `src/lib/error-taxonomy.test.ts:295`, `src/lib/error-taxonomy.test.ts:296`, `src/lib/error-taxonomy.test.ts:297`, `src/lib/error-taxonomy.test.ts:298`, `src/lib/error-taxonomy.test.ts:315`, `src/lib/error-taxonomy.test.ts:316`, `src/lib/error-taxonomy.test.ts:318`, `src/lib/error-taxonomy.test.ts:333`, `src/lib/error-taxonomy.test.ts:338`, `src/lib/error-taxonomy.test.ts:339`, `src/lib/error-taxonomy.test.ts:363`, `src/lib/error-taxonomy.test.ts:364`, `src/lib/error-taxonomy.test.ts:365`, `src/lib/error-taxonomy.test.ts:396`, `src/lib/error-taxonomy.test.ts:401`, `src/lib/error-taxonomy.test.ts:402`, `src/lib/error-taxonomy.test.ts:403`, `src/lib/error-taxonomy.test.ts:404`, `src/lib/error-taxonomy.test.ts:419`, `src/lib/error-taxonomy.test.ts:424`, `src/lib/error-taxonomy.test.ts:425`

```text
// transport-shaped response stub — exactly the surface parseErrorInner /
// classifyErrorBody read (status, statusText, headers, one body read), so the
// src/test/fetch-stub.ts — one implementation for every suite (#38).
// neither timestamp nor header → copy that states the fact without a time
// i18next v23 pluralization: the count drives the _one / _other variant —
// the old `plural` option hand-glued an "s" onto the number
// i18next returns the key itself for a missing key — the taxonomy must not
// show it, and it must not fall back to a second English table either
// the auth form path shows its validation copy via the status rows —
// classifyCode's toUpperCase() never sees the non-string code
// 403 = the org-guard's membership gate: YOUR session does not belong to
// that org (fail-closed, an unknown orgId included)
// 404 = module-org's row check: THAT user is not in the org
// the code alone cannot tell them apart, so classifyCode (code-only)
// leaves the leaf to the status rows
// The backend's settlement domain is hyphenated
// (src/modules/contract-settlement/errors.ts); the camelCase form is the
// legacy mock dialect and must keep mapping too.
// A missing balance row is the same remedy (top up) and never a 404 hunt.
// the option is hidden for non-operators, so the 403 only reaches a stale
// session — no retry semantics, just the guidance copy
// a foreign namespace cannot borrow it; unmapped deployment codes keep
// formatApiError rendering
// ADR-0045: weights live on ModelScope — a dead link is terminal and
// user-fixable, so the copy names the remediation, never a retry.
// the timeline predicate matches the same leaf contract — full code, bare
// leaf, case-insensitive — and nothing else
// A renewal re-reads the basis on the endpoint's own slice; a slice with
// no current measurement has nothing to renew a promise on. The endpoint
// keeps serving until its window ends — so the copy states that, and
// offers no retry.
// A model above the platform's serving scope is a PRODUCT boundary, not a
// fault: the copy names both ways out — a smaller model, or the
// licence/delivery line — and never a retry.
// a deleted (or never-existed) deployment is terminal: the copy says it in
// words, so the page never shows `deployment-lifecycle.DEPLOYMENT_NOT_FOUND: …`
// the namespace guard still holds — a foreign namespace keeps the
// formatApiError rendering, and so does every unmapped deployment leaf
// gh #198 retires the pin-first training precondition — an unstaged hub base
// is refused only when its upstream is definitively dead, under the same leaf
// the deployment row uses (the matcher is namespace-agnostic, so
// training-lifecycle hits it too). No pin action is left to classify.
// useFailureHints reads kind === 'quota' for JobErrorHint's quota guidance;
// the status rows alone would have said rate-limit
// …while a synthetic code without quota wording keeps the status fallback
// auth.USER_NOT_FOUND must not resolve as the member "user not found" copy
// …and the auth scope guards its rows the same way: org.USER_NOT_FOUND
// must not become the phone-registration copy
// 旧写法把词缀当参数传（{ s, plural }），中文渲染成「5 秒s后重试」。
// 这里过真的 i18n 实例：i18next v23 按 count 选 _one / _other 变体，
// 数字必须真的印出来，count=1 与 count=2 必须读得出差别。
// the namespace guard holds — a foreign namespace keeps the raw rendering
// POST /training/jobs/{jobId}/resume answers with a VERDICT, and the four
// refusals have four different remedies. The page used to paste one
// blanket "not enough resources" suffix on every resume ApiError, which
// asserted an OOM the wire never claimed (ADR-0076).
// The 404 is a missing thing; the 409s are refusals, not faults.
// The dead-hub-base leaf has no training copy row (the deployments family
// owns it) — resume must not dress it up as an out-of-resources refusal.
```

### `src/lib/error-taxonomy.ts:1`, `src/lib/error-taxonomy.ts:2`, `src/lib/error-taxonomy.ts:3`, `src/lib/error-taxonomy.ts:4`, `src/lib/error-taxonomy.ts:5`, `src/lib/error-taxonomy.ts:7`, `src/lib/error-taxonomy.ts:8`, `src/lib/error-taxonomy.ts:10`, `src/lib/error-taxonomy.ts:11`, `src/lib/error-taxonomy.ts:12`, `src/lib/error-taxonomy.ts:13`, `src/lib/error-taxonomy.ts:14`, `src/lib/error-taxonomy.ts:15`, `src/lib/error-taxonomy.ts:16`, `src/lib/error-taxonomy.ts:17`, `src/lib/error-taxonomy.ts:18`, `src/lib/error-taxonomy.ts:19`, `src/lib/error-taxonomy.ts:20`, `src/lib/error-taxonomy.ts:21`, `src/lib/error-taxonomy.ts:22`, `src/lib/error-taxonomy.ts:25`, `src/lib/error-taxonomy.ts:28`, `src/lib/error-taxonomy.ts:31`, `src/lib/error-taxonomy.ts:37`, `src/lib/error-taxonomy.ts:45`, `src/lib/error-taxonomy.ts:49`, `src/lib/error-taxonomy.ts:51`, `src/lib/error-taxonomy.ts:53`, `src/lib/error-taxonomy.ts:57`, `src/lib/error-taxonomy.ts:58`, `src/lib/error-taxonomy.ts:59`, `src/lib/error-taxonomy.ts:65`, `src/lib/error-taxonomy.ts:66`, `src/lib/error-taxonomy.ts:85`, `src/lib/error-taxonomy.ts:86`, `src/lib/error-taxonomy.ts:87`, `src/lib/error-taxonomy.ts:94`, `src/lib/error-taxonomy.ts:95`, `src/lib/error-taxonomy.ts:96`, `src/lib/error-taxonomy.ts:99`, `src/lib/error-taxonomy.ts:106`, `src/lib/error-taxonomy.ts:107`, `src/lib/error-taxonomy.ts:108`, `src/lib/error-taxonomy.ts:125`, `src/lib/error-taxonomy.ts:126`, `src/lib/error-taxonomy.ts:127`, `src/lib/error-taxonomy.ts:136`, `src/lib/error-taxonomy.ts:137`, `src/lib/error-taxonomy.ts:138`, `src/lib/error-taxonomy.ts:139`, `src/lib/error-taxonomy.ts:140`, `src/lib/error-taxonomy.ts:141`, `src/lib/error-taxonomy.ts:142`, `src/lib/error-taxonomy.ts:143`, `src/lib/error-taxonomy.ts:169`, `src/lib/error-taxonomy.ts:174`, `src/lib/error-taxonomy.ts:175`, `src/lib/error-taxonomy.ts:176`, `src/lib/error-taxonomy.ts:177`, `src/lib/error-taxonomy.ts:192`, `src/lib/error-taxonomy.ts:193`, `src/lib/error-taxonomy.ts:194`, `src/lib/error-taxonomy.ts:195`, `src/lib/error-taxonomy.ts:196`, `src/lib/error-taxonomy.ts:197`, `src/lib/error-taxonomy.ts:203`, `src/lib/error-taxonomy.ts:204`, `src/lib/error-taxonomy.ts:205`, `src/lib/error-taxonomy.ts:206`, `src/lib/error-taxonomy.ts:228`, `src/lib/error-taxonomy.ts:230`, `src/lib/error-taxonomy.ts:231`, `src/lib/error-taxonomy.ts:232`, `src/lib/error-taxonomy.ts:235`, `src/lib/error-taxonomy.ts:236`, `src/lib/error-taxonomy.ts:241`, `src/lib/error-taxonomy.ts:242`, `src/lib/error-taxonomy.ts:243`, `src/lib/error-taxonomy.ts:244`, `src/lib/error-taxonomy.ts:254`, `src/lib/error-taxonomy.ts:255`, `src/lib/error-taxonomy.ts:256`, `src/lib/error-taxonomy.ts:257`, `src/lib/error-taxonomy.ts:280`, `src/lib/error-taxonomy.ts:281`, `src/lib/error-taxonomy.ts:282`, `src/lib/error-taxonomy.ts:291`, `src/lib/error-taxonomy.ts:292`, `src/lib/error-taxonomy.ts:293`, `src/lib/error-taxonomy.ts:317`, `src/lib/error-taxonomy.ts:318`, `src/lib/error-taxonomy.ts:319`, `src/lib/error-taxonomy.ts:320`, `src/lib/error-taxonomy.ts:321`, `src/lib/error-taxonomy.ts:322`, `src/lib/error-taxonomy.ts:323`, `src/lib/error-taxonomy.ts:334`, `src/lib/error-taxonomy.ts:338`, `src/lib/error-taxonomy.ts:339`, `src/lib/error-taxonomy.ts:340`, `src/lib/error-taxonomy.ts:342`, `src/lib/error-taxonomy.ts:343`, `src/lib/error-taxonomy.ts:344`, `src/lib/error-taxonomy.ts:346`, `src/lib/error-taxonomy.ts:347`, `src/lib/error-taxonomy.ts:348`, `src/lib/error-taxonomy.ts:350`, `src/lib/error-taxonomy.ts:351`, `src/lib/error-taxonomy.ts:352`, `src/lib/error-taxonomy.ts:353`, `src/lib/error-taxonomy.ts:354`, `src/lib/error-taxonomy.ts:356`, `src/lib/error-taxonomy.ts:357`, `src/lib/error-taxonomy.ts:358`, `src/lib/error-taxonomy.ts:359`, `src/lib/error-taxonomy.ts:360`, `src/lib/error-taxonomy.ts:362`, `src/lib/error-taxonomy.ts:363`, `src/lib/error-taxonomy.ts:364`, `src/lib/error-taxonomy.ts:365`, `src/lib/error-taxonomy.ts:366`, `src/lib/error-taxonomy.ts:371`, `src/lib/error-taxonomy.ts:372`, `src/lib/error-taxonomy.ts:373`, `src/lib/error-taxonomy.ts:375`, `src/lib/error-taxonomy.ts:376`, `src/lib/error-taxonomy.ts:377`, `src/lib/error-taxonomy.ts:378`, `src/lib/error-taxonomy.ts:379`, `src/lib/error-taxonomy.ts:380`, `src/lib/error-taxonomy.ts:381`, `src/lib/error-taxonomy.ts:382`, `src/lib/error-taxonomy.ts:383`, `src/lib/error-taxonomy.ts:384`, `src/lib/error-taxonomy.ts:385`, `src/lib/error-taxonomy.ts:386`, `src/lib/error-taxonomy.ts:391`, `src/lib/error-taxonomy.ts:392`, `src/lib/error-taxonomy.ts:393`, `src/lib/error-taxonomy.ts:394`, `src/lib/error-taxonomy.ts:404`, `src/lib/error-taxonomy.ts:405`, `src/lib/error-taxonomy.ts:406`, `src/lib/error-taxonomy.ts:413`, `src/lib/error-taxonomy.ts:414`, `src/lib/error-taxonomy.ts:420`, `src/lib/error-taxonomy.ts:440`, `src/lib/error-taxonomy.ts:441`, `src/lib/error-taxonomy.ts:442`, `src/lib/error-taxonomy.ts:472`, `src/lib/error-taxonomy.ts:473`

```text
// error-taxonomy — ONE home for "what does this error mean and what do we
// show/do", for any ApiError | GatewayApiError | unknown. Folds the five
// humanize* tables (Login/Register/PhoneAuthForm, Contracts, OrgMembers,
// useInvoiceRequest) and the behavioral code sniffers (Playground,
// useInferenceRunner, useJobActions) into two entry points:
//   classifyCode(code)          → { kind, action? }        (code only, no error object needed)
//   explainError(e, opts)       → { message, kind, retryAfter?, action?, field?, debugCode? }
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
/** Exactly what callers branch on today: runner (rate-limit/cold-start), job hints (quota/dead-link), auth copy, missing-field recovery, unknown. */
/** Behavioral recoveries callers act on (Playground field focus/select-org). The training dead-hub-base hint keys on `isUpstreamUnreachableCode(errCode)`, not an action. */
/** Message family — which page's copy table applies. Classification is family-agnostic. */
/** What we show — family copy when a rule maps, else formatApiError semantics (auth: the site fallback). */
/** Raw `code: message` for <details> debug — never the primary UI. */
/** Per-site fallback copy (formatApiError contract — each site passes its own literal). */
/** Scoped copy needs a translator — the locales own the wording. */
/** No scope → no copy table; the message is the caller's own rendering. */
// Read before any formatting/translation touches them. Typed errors carry the
// fields directly; non-object rejections contribute none (duck-typing keeps
// pre-classified raw failures usable, mirroring useJobActions' JobFailure).
// classifyErrorBody spreads flat bodies unchecked — `code` can be any
// JSON value at runtime; a non-string is a codeless error, never a crash
// A wire code is `[namespace.]LEAF` — match the leaf exactly (case-insensitive)
// at a '.' boundary. No substring matching: `hub.POWER_USER_NOT_FOUND` and
// `x.SUBTRADE_NOT_FOUND` match no `USER_NOT_FOUND` / `TRADE_NOT_FOUND` rule.
// Transport-minted fallback code (`http.<status}`) — the wire sent NO code
// (classifyErrorBody's raw-text/unrecognized branch). Not a wire code: never
// matched by code rules, no namespace to guard.
/** True for the ADR-0045 dead-upstream-link failure code — surfaces that render
 *  a raw failure record (deployment timeline) use the remediation copy instead
 *  of `code: cause`. Same leaf contract as the message rules above. */
// Namespace guard for message rules: a namespaced code must carry the family's
// namespace; a bare leaf defers family disambiguation to the caller's scope —
// as does a synthetic transport code (it carries no wire namespace at all).
// The prepaid balance is the spending cap: a purchase that the wallet cannot
// cover is a consumption gate, not a defect (the balance is topped up, then
// the purchase is retried).
// NOTE: `NOT_A_MEMBER` is deliberately NOT in this bucket. One wire leaf,
// two different facts, and only the STATUS tells them apart:
//   403 org.NOT_A_MEMBER — the org-guard's membership gate: the CALLER's
//     session does not belong to the claimed org (fail-closed, an unknown
//     orgId included) → kind 'forbidden';
//   404 org.NOT_A_MEMBER — module-org's row check: the TARGET user is not
//     in the org → kind 'not-found' (the status row below).
// The code alone cannot decide, so the leaf rides the status rows.
// Status fallback when no code rule matches (unmapped codes only).
// 403 is the org-guard's / the permission gates' answer — the caller is
// known, the request is simply not allowed (a session that does not belong
// to the claimed org, an operator-only route, a scope the key does not
// admit). It is NOT a missing resource.
// Codeless fallback — pinned by useJobActions.test.tsx (ife-1): upstream
// failures can arrive as plain errors whose only signal is the raw wire
// message wording ("NO_CAPACITY for this gpuType"). Applied ONLY when the
// error carries no WIRE code — none at all, or a synthetic `http.<status>`
// transport fallback. Real wire codes stay exact/prefix-matched only, and the
// raw wire message (never the rendered/translated display) is what's read.
// No wire code (empty or synthetic `http.<status>` — the transport's
// fallback where the wire sent none): raw-message wording first, then the
// status rows. Real wire codes are decided by exact/prefix rules alone —
// wording never runs beside a code.
// core.INVALID_ARGUMENT is the shared Zod shape
// The backend's settlement domain is hyphenated (`contract-settlement.*`,
// src/modules/contract-settlement/errors.ts) — the camelCase form is the
// legacy mock dialect and is kept accepted so an old mock answer still maps.
// A purchase is paid out of the prepaid balance, so the settlement domain
// answers on the deploy path too (BALANCE_INSUFFICIENT / BALANCE_NOT_FOUND).
// Rate-limited copy interpolates the retry seconds (auth.errors.rateLimitedRetry).
// i18next v23 pluralization: the locale carries `rateLimitedRetry_one` /
// `rateLimitedRetry_other` and picks the variant from `count` — the legacy
// `plural` option (a hand-glued "s") is what made the Chinese read "5 秒s后重试".
// gh #291: a locked phone answers 423 auth.ACCOUNT_LOCKED with Retry-After
// and details.unlockAt / details.retryAfterSeconds carrying the same wait.
// Prefer the absolute expiry (the window can be up to 24h); fall back to the
// header seconds, then to copy that states the fact without a time.
// Auth rows: phone-OTP codes first (an
// INVALID_OTP is a 401, INVALID_PHONE a 400 — the copy must talk about the
// code/phone, not email+password), then the generic status branches.
// 注册闸门关闭（后端 AUTH_REGISTRATION_OPEN=false → 403 auth.REGISTRATION_CLOSED）：
// 控制台那面若还没切到「注册关闭」，提交时也会撞到这个码 —— 说成人话，别把后端
// 的英文 message 直接印在表单上。
// ONE leaf, TWO facts — the status separates them (the kind does too:
// 403 → 'forbidden', 404 → 'not-found'):
//   403 → the org-guard's membership gate: YOUR session does not belong
//          to this organization (a stale or foreign session);
//   404 → module-org's row check: THAT user is not in the organization.
// The 403 copy names the caller, the 404 copy names the target — one
// subject each, because the old single copy reversed the 403's subject.
// real wire leaf is INVOICE_ALREADY_REQUESTED (invoicing.*); ALREADY_REQUESTED kept as the short form
// A deployment that is gone (deleted, or never existed under this org) has
// no retry and no remediation beyond going back to the list — the copy says
// "not found" in words instead of leaking the wire leaf.
// ADR-0041: metered creates are operator-roster-gated; the console hides
// the option via GET /deployments/metered-eligibility, so this copy only
// surfaces for stale sessions (roster changed mid-flight) — no retry.
// ADR-0045: weights live on ModelScope — a deleted/unreachable upstream
// repo is terminal and user-fixable (fix the repo or re-import), so the
// copy names the remediation instead of a retry.
// ADR-0052 #56: a renewal re-reads the basis on the endpoint's OWN slice,
// and a slice with no current measurement has no figure to renew a
// promise on. The refusal is not a fault and not a retry — the endpoint
// keeps serving until its window ends, and the alternatives that ARE
// sellable ride the refusal body.
// ADR-0069/0070: the platform sells dedicated endpoints for models up to
// 40B parameters; the class above is served through the licence/delivery
// line (a contract order, not a package price). A bigger model is a
// PRODUCT boundary, not a fault and not a retry — the copy names both
// ways out.
// The purchase is paid out of the prepaid balance: the settlement domain
// refuses it when the org has no balance row at all (404) or when the
// balance cannot cover the tier price (409). Both are answered in words —
// the remedy is the same (top up), and the wire leaf stays in the debug
// line, never in the headline.
// A job that is gone (deleted, or never existed under this org) has no
// retry and no remediation beyond going back to the list — the copy says
// "not found" in words instead of leaking the wire leaf.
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
// QUOTA_EXCEEDED/NO_CAPACITY (429 with a Retry-After) deliberately has no
// copy row: `kind` already resolves to 'quota', and the quota panel
// (JobErrorHint) is where that fact is stated — the message stays the raw
// rendering rather than a second, looser sentence about the same ceiling.
// translate — the locales are the only place the wording lives. i18next
// returns the key itself when a key is missing, so a missing key (or no
// translator at all) degrades to the caller's own fallback copy.
// Browser fetch failures are codeless — matched structurally (TypeError:
// Chrome/Safari/undici; DOMException NetworkError: Firefox), never on message text.
/**
 * THE error explainer: message (family copy or formatApiError rendering),
 * kind, retryAfter, and the recovery action for any thrown value.
 * - `scope` selects the copy family (members.USER… vs auth.USER…); without it
 *   the message is formatApiError's rendering.
 * - auth keeps its form contract: mapped copy or the site fallback (wire
 *   messages never become primary auth UI), `field` hint, `debugCode` details.
 */
// same namespace guard as every other scope — `org.USER_NOT_FOUND` must
// not resolve as the auth phone copy (bare/synthetic codes defer to the
// caller's scope)
// A malformed wire code (non-string, normalized away in rawFields) leaves
// nothing to prefix — show the raw message, never formatApiError's `null: …`.
```
