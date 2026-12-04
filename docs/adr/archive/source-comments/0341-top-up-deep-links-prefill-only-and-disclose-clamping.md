---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0341-top-up-deep-links-prefill-only-and-disclose-clamping.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 617e1a30510956217f2b1c299d28032b26f4407b0b4ef918972e803d0dd7808e
---

# Frontend ADR-0341: Top-up deep links prefill only and disclose clamping

## Context

Refill reminders share the topup query parameter with Alipay success/cancel return sentinels, and a calculated shortfall can fall outside the cashier’s accepted range.

## Decision

Accept only positive plain decimal amounts as prefills, preserve sentinel and manual-form behavior, clamp to the same ¥10–¥50,000 server window, disclose adjustment, and never auto-pay from a link.

## Consequences

Deep links remain actionable without confusing return-flow sentinels or charging without customer intent.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useWallet.test.tsx:1`, `src/pages/billing/useWallet.test.tsx:2`, `src/pages/billing/useWallet.test.tsx:3`, `src/pages/billing/useWallet.test.tsx:4`, `src/pages/billing/useWallet.test.tsx:5`, `src/pages/billing/useWallet.test.tsx:6`, `src/pages/billing/useWallet.test.tsx:7`, `src/pages/billing/useWallet.test.tsx:8`

```text
// `?topup=<amount>` — the refill reminder's action (backlog 31's "recurring
// reminder with a payment link") landing on the console's top-up page.
//
// The SAME query param already carries the Alipay return flow's success/cancel
// sentinels, so this pins the three-way split: a positive number pre-fills the
// custom amount (clamped to the page's own ¥10..¥50,000 window, and the clamp
// is stated rather than swallowed), the sentinels keep their flow, and absence
// leaves the manual form exactly as it was.
```

### `src/pages/billing/useWallet.ts:15`, `src/pages/billing/useWallet.ts:33`, `src/pages/billing/useWallet.ts:76`, `src/pages/billing/useWallet.ts:97`, `src/pages/billing/useWallet.ts:98`, `src/pages/billing/useWallet.ts:103`, `src/pages/billing/useWallet.ts:104`, `src/pages/billing/useWallet.ts:105`

```text
/** Single top-up bounds, in cents — the SAME window POST /billing/topup
 *  enforces server-side (¥10..¥50,000). The custom form and a `?topup=` deep
 *  link are both held to it here, so neither can hand the cashier an amount
 *  the API will refuse. */
/**
 * Resolve the `?topup=` query value into a pre-fill, or null for "no pre-fill".
 *
 * The SAME param already carries the Alipay return flow's `success`/`cancel`
 * sentinels, so only a positive plain number counts as a pre-fill; sentinels,
 * junk and absence all leave the manual form exactly as it was.
 *
 * A shortfall outside the top-up window is CLAMPED rather than passed through:
 * the reminder names what the cycle needs, which can legitimately sit below the
 * ¥10 minimum or above the ¥50,000 maximum, and a link that preselects an
 * amount the cashier refuses is not an action. `clamped` is returned so the
 * wallet can say out loud that it adjusted the figure instead of quietly
 * showing a number the notice never asked for.
 */
/**
 * PAYG wallet — pooled prepaid usage balance (GET /balances) + Alipay top-up
 * checkout (POST /billing/topup). The only funding instrument on the customer
 * side (ADR-0036 decision 5): no subscription, no platform fee.
 * `?topup=success` return flow polls the balance until the reconcile sweep
 * credits it (~60s cadence server-side).
 *
 * `?topup=<amount>` (a positive plain number) is the refill reminder's action:
 * the shortfall in yuan, pre-filled into the custom-amount field — clamped to
 * this page's own top-up window, with the clamp stated in the UI.
 */
// The primitive, not the object: `parseTopupPrefill` returns a fresh object
// every render, so depending on it would re-run the effect every render.
// A second deep link landing on the mounted page (or the param being added
// to it) re-fills the field. The param is never auto-paid: it only selects an
// amount, and paying stays the customer's own click.
```

### `src/pages/billing/WalletCard.tsx:107`

```text
/* The reminder's action landing here: say where the amount came
                from and what was done to it, then leave the payment itself to
                the customer's click — nothing is ever charged from a link. */
```
