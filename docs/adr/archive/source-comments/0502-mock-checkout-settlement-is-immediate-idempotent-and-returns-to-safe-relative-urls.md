---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0502-mock-checkout-settlement-is-immediate-idempotent-and-returns-to-safe-relative-urls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0900173d1fb0a933f30332acc9c6c0053348aafd8de44f3fff405aa5869c7162
---

# Frontend ADR-0502: Mock checkout settlement is immediate, idempotent, and returns to safe relative URLs

## Context

No Alipay provider exists, but wallet and prepaid-order return flows must work.

## Decision

Topup and order checkout create confirmed trades and apply credits/receipts/order settlement in-call. Wallet funding is kind topup, order receipts are kind order-payment, and grants remain distinct. Topup is bounded 1000..5_000_000; contract checkout uses server order amount, PREPAY-only and draft-only. Credits are idempotent and return URLs are relative allowlisted paths.

## Consequences

First poll sees the balance, retries cannot double-credit, paid funding provenance stays distinguishable from grants, and no external redirect is needed.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/billing.ts:189`, `mock/handlers/mlops/billing.ts:190`, `mock/handlers/mlops/billing.ts:191`, `mock/handlers/mlops/billing.ts:192`, `mock/handlers/mlops/billing.ts:193`, `mock/handlers/mlops/billing.ts:194`, `mock/handlers/mlops/billing.ts:195`, `mock/handlers/mlops/billing.ts:196`, `mock/handlers/mlops/billing.ts:221`, `mock/handlers/mlops/billing.ts:222`, `mock/handlers/mlops/billing.ts:223`, `mock/handlers/mlops/billing.ts:234`, `mock/handlers/mlops/billing.ts:242`, `mock/handlers/mlops/billing.ts:243`, `mock/handlers/mlops/billing.ts:248`, `mock/handlers/mlops/billing.ts:249`, `mock/handlers/mlops/billing.ts:250`, `mock/handlers/mlops/billing.ts:251`, `mock/handlers/mlops/billing.ts:252`, `mock/handlers/mlops/billing.ts:253`, `mock/handlers/mlops/billing.ts:254`, `mock/handlers/mlops/billing.ts:255`, `mock/handlers/mlops/billing.ts:292`, `mock/handlers/mlops/billing.ts:293`, `mock/handlers/mlops/billing.ts:306`

```text
// ── Billing topup (ADR-0041 wallet funding — the LIVE funding path) ──
// POST /billing/topup → 201 {checkout:{sessionId,url,customerId}}, mirroring
// billing-reconcile's route (amountCents bounds 1000..5_000_000 per
// walletTopupCheckoutSchema). Deliberate deviation: with no Alipay provider
// the mock settles the trade INSTANTLY — it records a confirmed
// billing_reconcile_trades row (invoice-requests can target it) and credits
// the org's pooled balance right away, so the ?topup=success return flow
// shows the new balance on the first poll instead of never.
// Credit the pooled prepaid balance (create-on-first-credit, like the
// reconcile sweep's confirm path), with an idempotent entry keyed on the
// trade so a retried checkout can't double-credit.
// paid wallet funding — distinct from order receipts and grants
// Relative url — passes the console's safeCheckoutTarget allowlist and
// lands back on /billing where the balance poll shows the credit.
// ── Contract PREPAY order checkout (gh #199 slice 1, decision C) ──
// POST /billing/order-checkout → {checkout:{sessionId,url,customerId}},
// mirroring billing-reconcile.createOrderPaymentCheckout: the ORDER's
// contracted amount (never client-supplied), PREPAY-only, draft-only.
// Same deliberate deviation as /billing/topup: with no Alipay provider the
// mock settles INSTANTLY — confirmed trade (orderId set, the field that
// routes the sweep's order branch), receipt + order-payment credit +
// order→settled, all in the checkout call.
// settleOrderTradePayment, minus the provider query: receipt (idempotent
// per reference) → order-payment credit → order settles.
// Relative url — passes safeCheckoutTarget and lands back on /contracts.
```
