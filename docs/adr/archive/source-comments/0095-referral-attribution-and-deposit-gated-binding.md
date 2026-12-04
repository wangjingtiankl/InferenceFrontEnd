---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0095-referral-attribution-and-deposit-gated-binding.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6335e32d4d211d976e6fcf0eb41b14efb85306956aabb489925303e69e5fc9ba
---

# Frontend ADR-0095: Referral attribution and deposit-gated binding

## Context

Acquisition replaced the retired unconditional launch grant with marketing attribution and an org-scoped referral bind.

## Decision

Keep attribution inputs narrow and privacy-preserving; let the backend own reward settlement and binding idempotency. Treat storage and the browser latch as best-effort, and render definitive referral answers as calm state rather than errors.

## Consequences

No signup credit is invented client-side, malformed or free-form tracking input is discarded, unavailable storage cannot block a valid bind, and repeat calls cannot create repeat rewards.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/acquisition.ts:3`, `src/lib/acquisition.ts:4`, `src/lib/acquisition.ts:5`, `src/lib/acquisition.ts:6`, `src/lib/acquisition.ts:7`, `src/lib/acquisition.ts:8`, `src/lib/acquisition.ts:10`, `src/lib/acquisition.ts:11`, `src/lib/acquisition.ts:12`, `src/lib/acquisition.ts:13`, `src/lib/acquisition.ts:14`, `src/lib/acquisition.ts:15`, `src/lib/acquisition.ts:16`, `src/lib/acquisition.ts:17`, `src/lib/acquisition.ts:18`, `src/lib/acquisition.ts:20`, `src/lib/acquisition.ts:21`, `src/lib/acquisition.ts:22`, `src/lib/acquisition.ts:26`, `src/lib/acquisition.ts:32`, `src/lib/acquisition.ts:39`, `src/lib/acquisition.ts:55`, `src/lib/acquisition.ts:71`, `src/lib/acquisition.ts:82`, `src/lib/acquisition.ts:86`, `src/lib/acquisition.ts:97`, `src/lib/acquisition.ts:102`, `src/lib/acquisition.ts:103`, `src/lib/acquisition.ts:106`, `src/lib/acquisition.ts:118`, `src/lib/acquisition.ts:122`, `src/lib/acquisition.ts:133`, `src/lib/acquisition.ts:144`, `src/lib/acquisition.ts:145`, `src/lib/acquisition.ts:146`, `src/lib/acquisition.ts:149`, `src/lib/acquisition.ts:165`, `src/lib/acquisition.ts:180`, `src/lib/acquisition.ts:181`, `src/lib/acquisition.ts:184`

```text
// Replaces the launch-grant claim path (ADR-0037, retired): there is no
// unconditional signup credit — the first-topup match is issued by the
// backend when a top-up settles, and referral binding is the only
// acquisition action left for the client. The marketing surface still
// marks which CTA opened the signup (channel + opaque source slug — never
// a URL or free text) and invite links carry `?ref=<inviter org id>`.
// On the org's first authenticated interaction the org-scoped ReferralBind
// component POSTs the pending code through resources/acquisition.bindReferral
// — the backend's "one binding per invitee" partial-unique index is the
// authority, and the referral_rewards aging row is what actually releases
// the ¥20/¥20 pair seven days after the invitee's first top-up settles
// without a refund. The localStorage latch below exists only to stop this
// browser from re-firing the call on every reload — a definitive answer or
// a dropped code closes it. A stale latch means one extra bind call that
// answers existing, never a repeated reward.
// Everything below stays deliberately narrow: whitelisted channel, bounded
// slug, a uuid-shaped referral code, and the org-keyed latch. Tracking
// params, cookies, device fingerprinting — not here.
/** Attributed channel whitelist — mirrors the backend acquisition channel
 *  enum (docs/adr/0042, resources/acquisition.ts pins it to the wire).
 *  `unknown` is the catch-all for entries whose channel cannot be named. */
/** The wire reason union for POST /acquisition/referral-bind — kept local
 *  rather than re-deriving from the OpenAPI schema so a contract change
 *  fails loudly here (resources/acquisition.ts pins it to the wire). */
/** attributionSlug — the marketing-side guardrail. Free-form ?utm_source=-
 *  style values would otherwise smuggle URLs and raw user text into the
 *  fact row; we only accept short lowercase slugs and drop anything else
 *  instead of sending junk the server must refuse. */
/** readAcquisitionEntry — returns the stored CTA marker, or null when none
 *  has been recorded. A corrupted/out-of-whitelist channel converges to
 *  `unknown` rather than failing: entry markers are facts, never errors. */
/** markAcquisitionEntry — records where a signup CTA click came from.
 *  Idempotent under repeated clicks; attribution is first-write-wins
 *  upstream but this browser's marker is intentionally overwritten only
 *  by an explicit new CTA mark, not by ensureAcquisitionEntry(). */
// storage unavailable — the bind still works, attribution just goes unknown
/** ensureAcquisitionEntry — fires when the org's first authenticated
 *  interaction arrives without a marker (direct /register visit, bookmark,
 *  in-product nudge). Stamps `unknown` so the referral bind sends a real
 *  row instead of a hole; never overwrites a real channel. */
// storage unavailable — same as above
// Invite links land as ?ref=<inviter org id>. The code is a uuid — anything
// else is junk and is dropped instead of being carried to the bind call.
/** captureReferralCode — stores a pending invite code from the current
 *  URL's `ref` param, or a code handed in directly by the register form.
 *  First-code-wins: a second invite link does not overwrite a pending
 *  one — attribution follows whoever actually brought the user. */
// storage unavailable — the invite just doesn't bind on this browser
/** pendingReferralCode — the stored invite code awaiting the bind call, or
 *  null. Returning it does NOT consume it: the code clears only when the
 *  endpoint answers definitively (or storage is wiped). */
/** clearReferralCode — drops the pending invite code after a definitive
 *  bind answer (bound/existing/refused). */
// Module-level Set — one bind attempt per org per page load, before any
// network call. Closes permanently via markReferralBound once the endpoint
// answered (or there was no code to send); a reload stops re-attempting.
/** beginReferralBind — returns true exactly once per org per page load.
 *  A 5xx/timeout is the only non-definitive outcome: the latch stays open
 *  for the retry on the next load. */
// latch already in the module set; persistence is best-effort
// referralNotice maps the wire answer to a toast; an answer it cannot
// explain stays silent — a refusal is a state, never an error.
/** referralNotice — calm notice per answer. `existing` is silent: the user
 *  never asked for a bind, and re-announcing a stale binding is noise. */
```
