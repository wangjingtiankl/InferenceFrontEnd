---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0478-reserved-quote-promise-purchase-replay-and-renewal.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ef3f840edb18c3b731112155296af90589b0def6e6495fd2b20601c50faabb23
---

# Frontend ADR-0478: Reserved quote promise purchase replay and renewal

## Context

Reserved endpoints sell a measured declaration and duration, not a machine.

## Decision

Quotes always return 200 with a sellable/refusal discriminant. The opaque tenant-bound single-use handle freezes the arrangement and is the idempotency key. Purchase starts provisioning immediately and replay returns the original deployment without a second debit. Refusal leaves no endpoint, ledger row, spent handle, or balance change. Renewal uses expectedReservedUntil as a CAS base. Query validation precedes org lookup, menus and quotes share feasible rungs, and the console renders platform refusal packets rather than composing them.

## Consequences

Preview equals bill, retries cannot double-charge, infeasible declarations are not offered, and legacy rows render no invented promise.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-reserved-pricing.test.ts:4`, `mock/contract-reserved-pricing.test.ts:5`, `mock/contract-reserved-pricing.test.ts:6`, `mock/contract-reserved-pricing.test.ts:7`, `mock/contract-reserved-pricing.test.ts:8`, `mock/contract-reserved-pricing.test.ts:9`, `mock/contract-reserved-pricing.test.ts:10`, `mock/contract-reserved-pricing.test.ts:14`, `mock/contract-reserved-pricing.test.ts:15`, `mock/contract-reserved-pricing.test.ts:29`, `mock/contract-reserved-pricing.test.ts:59`, `mock/contract-reserved-pricing.test.ts:60`, `mock/contract-reserved-pricing.test.ts:64`, `mock/contract-reserved-pricing.test.ts:65`

```text
// The shape is the platform's, and it is the one thing a developer reads off
// the quote screen: base rate × window length × the duration multiplier
// (1.8 / 1.4 / 1.3 / 1.15 over the card-hour rate —
// F:/InferenceAndTrain/src/modules/deployment-lifecycle/service.ts:669-677,
// 766-776). The package is all-inclusive, so the unit multiplier DECAYS with
// the window and the TOTAL price grows ~linearly with it.
//
// names a card, so it cannot use the platform's per-card-second rate) — the
// shape is what has to match.
/** The measured seeded version — its detection ran, so the platform can
 *  promise for it. */
// ...~LINEARLY: the platform's multipliers (1.8 / 1.4 / 1.3 / 1.15) sit
// over seconds × rate, so a quarter is ~57× a day (90 × 1.15 / 1.8).
// The package is all-inclusive, so the per-day price DECAYS with the
// window (the platform's decaying multiplier) — it never grows.
```

### `mock/contract-reserved.test.ts:22`, `mock/contract-reserved.test.ts:23`, `mock/contract-reserved.test.ts:24`, `mock/contract-reserved.test.ts:71`, `mock/contract-reserved.test.ts:74`, `mock/contract-reserved.test.ts:81`, `mock/contract-reserved.test.ts:105`, `mock/contract-reserved.test.ts:106`, `mock/contract-reserved.test.ts:113`, `mock/contract-reserved.test.ts:114`, `mock/contract-reserved.test.ts:125`, `mock/contract-reserved.test.ts:126`, `mock/contract-reserved.test.ts:131`, `mock/contract-reserved.test.ts:138`, `mock/contract-reserved.test.ts:150`, `mock/contract-reserved.test.ts:165`, `mock/contract-reserved.test.ts:171`, `mock/contract-reserved.test.ts:172`, `mock/contract-reserved.test.ts:173`, `mock/contract-reserved.test.ts:182`, `mock/contract-reserved.test.ts:200`, `mock/contract-reserved.test.ts:201`, `mock/contract-reserved.test.ts:216`, `mock/contract-reserved.test.ts:217`, `mock/contract-reserved.test.ts:273`, `mock/contract-reserved.test.ts:274`, `mock/contract-reserved.test.ts:309`, `mock/contract-reserved.test.ts:310`, `mock/contract-reserved.test.ts:337`, `mock/contract-reserved.test.ts:338`, `mock/contract-reserved.test.ts:382`, `mock/contract-reserved.test.ts:444`, `mock/contract-reserved.test.ts:445`, `mock/contract-reserved.test.ts:462`, `mock/contract-reserved.test.ts:463`, `mock/contract-reserved.test.ts:464`, `mock/contract-reserved.test.ts:465`, `mock/contract-reserved.test.ts:488`, `mock/contract-reserved.test.ts:489`, `mock/contract-reserved.test.ts:491`, `mock/contract-reserved.test.ts:492`

```text
// The reserved path (ADR-0052 ticket #47): the quote answers 200 in BOTH
// cases, the handle IS the idempotency key, and the deployment entity is a
// purchase PROMISE — never a machine.
/** The measured seeded version — its detection ran, so the platform can
   *  promise for it. 0.6B: the mock publishes the measured interval. */
/** The second seeded version — still `validating`, nothing measured yet. */
/** Narrow the quote union on its discriminant — a sale and a refusal are
   *  different bodies. */
// The echo carries the RUNGS the platform priced — a declared 100 tok/s is
// sold as the 128 rung.
// ADR-0082 decisions 7/8 — the first load's class and band window. The
// 0.6B upload is cold and below the sample floor: interval only, no ETA.
// The percentile branch: a hub-pinned version is the mock's hot stand-in,
// and its 0.6B band carries enough samples for a P90.
// No samples for this band — the quote answers null, never a fallback.
// Nothing has been measured for the `validating` version → no_measurement.
// A counterfactual is SOLVED before it is offered: re-quoting it sells.
// The counterfactual is feasible — the console never gets a dead button.
// The promise is per-stream AT the declared concurrency (ADR-0072), so a
// concurrency above the ladder's top rung is answered with the rung the
// platform did measure — not with nothing.
// The counterfactual is feasible — the console never gets a dead button.
// 付款即启动: the purchase STARTS the endpoint — the row never waits in
// `creating` for a client PATCH {action:'start'}.
// The replay: same handle, same duration, same name → the ORIGINAL
// deployment, and no second debit.
// The balance moved by exactly the quoted tier price — preview ≡ bill, and
// the money actually left.
// A refused purchase leaves NOTHING: no endpoint, no ledger row, no spent
// handle — and the balance is untouched.
// The CAS base is the idempotency key: a stale base refuses BEFORE its
// debit, so the same order is never billed twice.
// A row bought before the promise contract promises nothing.
// A rung the menu publishes is a rung the quote can price — the menu
// never offers a triple the quote refuses.
// The menu route validates its query BEFORE any org-scoped lookup: a call
// missing modelId/versionId is a 400 core.INVALID_ARGUMENT — not a 404 and
// never a crash. The console's wizard guards this with `enabled`, so only
// direct API callers ever see it.
// The platform RENDERS the refusal (ADR-0052 §#60): the console draws
// the packet, it never composes one of its own.
// The counterfactuals are one-click declarations — the measured sibling
// is the way out of "nothing measured for this checkpoint".
```

### `mock/rows.ts:109`, `mock/rows.ts:127`, `mock/rows.ts:138`, `mock/rows.ts:153`, `mock/rows.ts:191`, `mock/rows.ts:196`, `mock/rows.ts:623`

```text
/** The promise a reserved endpoint was bought for (ADR-0052 / #47) — the
 *  LADDER RUNGS the platform priced, frozen on the row. Null on a row bought
 *  before the promise contract: the console renders a 历史包 badge instead of
 *  an invented promise. TWO ARMS (ADR-0084): a token promise carries the
 *  context axis, a speech promise (RTF, streams) has none. */
/** ADR-0041 duration tiers — the only purchasable reserved windows. */
/** A quote the platform will sell (ADR-0052 ticket #47) — the mock's quote
 *  store. The handle is opaque, tenant-bound, expiring and single-use; it
 *  names the frozen arrangement, and the purchase reads the arrangement back
 *  from HERE — never from a client-stated plan. */
/** The purchase that spent it; null = unspent. The handle IS the
   *  idempotency key, so this row is the replay ledger. */
/** ADR-0052 (#47) — the promise this endpoint was bought for; null on a row
   *  bought before the promise contract (and on every metered row). */
/** Internal: the quote this row was bought from — the tier table lives
   *  there, so preview ≡ bill holds inside the mock too. Never published. */
/** The reserved quote store (ADR-0052 / #47) — the handles the platform
   *  issued and the tiers they froze. The purchase reads the arrangement
   *  back from here. */
```

### `mock/seed/registry.ts:280`, `mock/seed/registry.ts:281`, `mock/seed/registry.ts:282`

```text
// ADR-0052 (#47) — the seeded rows predate the promise contract: they
// promise nothing, and the console renders a 历史包 badge for a package
// row rather than an invented promise.
```
