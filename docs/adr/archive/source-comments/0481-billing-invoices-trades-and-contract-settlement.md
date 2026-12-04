---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0481-billing-invoices-trades-and-contract-settlement.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9dd8c662bbb9d894dc06768c0214bc4ee428848a6eddf97952bb468367db4a7c
---

# Frontend ADR-0481: Billing invoices trades and contract settlement

## Context

Billing and contract seeds cover keyset usage lines, grants, invoices, trades, orders, receipts, and pooled balances.

## Decision

Only confirmed globally unique trades can be invoiced, and unknown or foreign trades share 404. Invoices start requested and back-office fields remain null. Contract orders confirm to terms or settle prepaid with a synthetic receipt; overdue is derived, not stored. Receipts are the only pooled-credit driver and are idempotent. Credit kind distinguishes top-up, order payment, and grant; operator-only confirmation and licence routes are not exposed to tenants.

## Consequences

Financial state remains reconcilable, demo error paths stay reachable, and tenant routes cannot perform operator actions.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-billing.test.ts:63`, `mock/contract-billing.test.ts:71`, `mock/contract-billing.test.ts:77`, `mock/contract-billing.test.ts:88`, `mock/contract-billing.test.ts:259`, `mock/contract-billing.test.ts:328`, `mock/contract-billing.test.ts:329`, `mock/contract-billing.test.ts:333`, `mock/contract-billing.test.ts:334`, `mock/contract-billing.test.ts:335`, `mock/contract-billing.test.ts:336`

```text
// Relative url keeps the demo redirect same-origin (safeCheckoutTarget).
// The credited ledger row classifies itself as paid funding (dogfood #6).
// walletTopupCheckoutSchema bounds: amountCents outside ¥10..¥50,000 → 400.
// Dashboard's usage meter reads limits.concurrency.{limit,running} verbatim.
// Back-office backfill fields stay null until issued — the console renders "—".
// Credit-side classification (dogfood #6): contract receipts ride kind
// 'order-payment' so the console never renders them as wallet top-ups.
// Confirm / record-payment / licence issuance moved to operator-only /admin
// routes (never edge-proxied — RC blocker 2026-09-27), so the mock serves no
// tenant path for them; assert absence rather than a status code (callAsync
// throws on unmatched routes).
```

### `mock/rows.ts:389`, `mock/rows.ts:390`, `mock/rows.ts:391`, `mock/rows.ts:396`, `mock/rows.ts:404`, `mock/rows.ts:405`, `mock/rows.ts:406`, `mock/rows.ts:411`, `mock/rows.ts:413`, `mock/rows.ts:426`, `mock/rows.ts:427`, `mock/rows.ts:428`, `mock/rows.ts:429`, `mock/rows.ts:430`, `mock/rows.ts:431`, `mock/rows.ts:445`, `mock/rows.ts:446`, `mock/rows.ts:457`, `mock/rows.ts:458`, `mock/rows.ts:470`, `mock/rows.ts:471`, `mock/rows.ts:472`, `mock/rows.ts:473`, `mock/rows.ts:479`

```text
// billing_reconcile_trades mirror — the invoicing module matches trades by the
// globally-unique out_trade_no (支付宝商户订单号); only 'confirmed' (settled)
// trades can be invoiced.
/** gh #199 order-checkout: set when the trade pays a contract order (the
   *  reconcile sweep settles the ORDER, never the wallet). null = wallet topup. */
// billing_invoice_ledger mirror — camelCase projection of the invoicing module's
// service.ts InvoiceRow. POST only ever writes status='requested';
// amountCents/invoiceNumber backfill and issued/voided belong to the back office.
/** XOR with orderId — null when the invoice is for a contract order. */
/** XOR with outTradeNo — null when the invoice is for a checkout trade. */
// contract_orders mirror — contract-settlement module (ADR-0030). Orders start
// 'draft'; confirm → 'confirmed' on terms (settlementPeriodDays set) or
// 'settled' for prepay (period NULL → synthetic 'prepay-confirm' full receipt in
// the same transaction). `overdue` is computed at the wire boundary (a confirmed
// terms order past its settlement interval), never stored. No plan/reservationId —
// the backend's createContractOrderSchema/contractOrderSchema carry neither.
// contract_payments mirror — receipts are the ONLY credit driver of the pooled
// balance; idempotent per (org, order, reference).
// contract_balances mirror — one pooled row per org (exists only after the
// first credit lands; {balance:null} is a valid GET answer).
// contract_balance_entries mirror — credit from payment receipts
// (idempotency key `order-payment:<orderId>:<reference>`), debit from drawdowns.
// `kind` classifies the credit side for reconciliation (dogfood #6): a promo
// grant must not render as a paid top-up. Debits are named by meterKey instead.
/** Credit-side classification — topup (wallet funding), order-payment
   *  (contract receipt), grant (promotional). Optional: rows without it fall
   *  back to the plain credit label on the console. */
```

### `mock/seed/billing.ts:24`, `mock/seed/billing.ts:25`, `mock/seed/billing.ts:26`, `mock/seed/billing.ts:27`, `mock/seed/billing.ts:90`, `mock/seed/billing.ts:91`, `mock/seed/billing.ts:96`, `mock/seed/billing.ts:97`, `mock/seed/billing.ts:98`, `mock/seed/billing.ts:99`, `mock/seed/billing.ts:100`, `mock/seed/billing.ts:127`, `mock/seed/billing.ts:128`

```text
// One row per billed unit (ADR-0027), pushed in chronological order so the
// zero-padded ids sort like the real ULID keyset. qwen-test carries the dense
// feed; llama-cold's stops where it scaled to zero; failed-demo only billed
// while it lived (~1–2 days ago).
// One line retired fully by an ops grant — exercises the per-line grant
// attribution cell (org_credit_grant_entries mirror, integer CNY cents).
// Three trades so every POST /billing/invoice-requests error path is demoable:
// …4001 confirmed (request succeeds), …4002 pending (400 TRADE_NOT_CONFIRMED),
// …4003 confirmed but already invoiced (409 — seeded 'requested' ledger row).
// Any other out_trade_no answers 404 TRADE_NOT_FOUND (same code as a foreign-org
// trade — no existence leak, mirrors invoicing.requestInvoice).
// One seeded 'requested' row so the Billing 发票 table renders out of the box;
// amountCents/invoiceNumber stay null until the (human) back office issues.
```

### `mock/seed/contracts.ts:17`, `mock/seed/contracts.ts:101`

```text
// ¥50,000 prepay — settled at confirm
// receipt, not a wallet top-up — the ledger labels it 回款
```
