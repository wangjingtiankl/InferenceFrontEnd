---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0188-contract-settlement-keeps-balance-and-grant-facts-separate.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6c15cee8a2e3c0c22f2c8b94ebd11a0ca6e69f550cb5cb48491a6ec8ff042a53
---

# Frontend ADR-0188: Contract settlement keeps balance and grant facts separate

## Context

The contracts resource owns orders, prepaid balance, grant remainder, and checkout.

## Decision

Accept a null paid row before first credit, keep grantCents beside it as a separate ledger, ignore retired debt fields, nest ledger keys under balance, and use the server-derived checkout amount with a safe cashier target.

## Consequences

A valid pre-credit state does not become a 404, grants are not added into paid balance, and the UI cannot invent debt, expiry, or payment amounts.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/contracts.ts:2`, `src/lib/resources/contracts.ts:3`, `src/lib/resources/contracts.ts:9`, `src/lib/resources/contracts.ts:10`, `src/lib/resources/contracts.ts:11`, `src/lib/resources/contracts.ts:12`, `src/lib/resources/contracts.ts:42`, `src/lib/resources/contracts.ts:58`, `src/lib/resources/contracts.ts:81`, `src/lib/resources/contracts.ts:100`

```text
// Product-owned `contract-settlement` module routes (ADR-0030 money path:
// contract → order → prepaid balance → drawdown → periodic settlement → 发票).
//   ok({balance, grantCents}) → dig the pair — the balance row is null until
//   the first credit lands (a valid state, NOT a 404) and the grant remainder
//   rides beside it as its OWN figure (ADR-0037), so the answer object is
//   never collapsed; the row inside it carries the null.
/**
 * GET /balances — the paid row and the GRANT remainder are two facts of ONE
 * answer (the wallet face renders both, and a grant may land before any
 * top-up, so the answer must survive a null row with its grant intact —
 * collapsing the answer to null would drop a real figure).
 * `grantCents` (ADR-0037) is the drawable platform GRANT remainder: a separate
 * ledger from the paid balance, always drawn first, expiring if unused — so it
 * is surfaced as its own figure and never added into `balance.balanceCents`.
 * The wire's legacy `receivableCents`/`overdue` fields are retired debt
 * concepts (ADR-0036: balance is the spending cap) and are NOT peeled — no
 * UI may be built on them (frontend-contract §8.1).
 * The wire carries no grant expiry date — the UI must not invent one. */
// Entries nest under 'balance' so the `balance` prefix refreshes the ledger too.
/** POST /billing/order-checkout — Alipay cashier session for a PREPAY draft
 *  order (gh #199 slice 1, decision C): the studio pays its own order through
 *  the same cashier the wallet top-up uses and the reconcile sweep settles
 *  the ORDER when the trade confirms. The amount is the order's contracted
 *  amount — server-derived, never client-supplied. TERMS orders (operator
 *  settlement path) answer 400 ORDER_CHECKOUT_UNSUPPORTED; non-draft 409.
 *  The caller must pass the returned url through safeCheckoutTarget before
 *  navigating (same rule as wallet topup). */
/** GET /balances — the pooled prepaid balance with the grant remainder beside
 *  it (the wallet's funding figures). {balance:null} until the first credit
 *  lands — a valid state, NOT a 404 — and `grantCents` defaults to 0 when the
 *  wire omits it, never a missing-field read. The row nulls, the answer does
 *  not: a no-row answer still carries the grant (see BalanceWire). */
```
