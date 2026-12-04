---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0503-invoice-requests-are-tenant-safe-schema-driven-and-idempotent-by-trade.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c214432c07a03efe3424430e09e6bbded83fc78dc58ff44412e0268ed1ebf189
---

# Frontend ADR-0503: Invoice requests are tenant-safe, schema-driven, and idempotent by trade

## Context

Invoices reference a topup trade or contract order.

## Decision

Query orgId wins over body. Missing/foreign/non-invoiceable trades share 404, only confirmed trades qualify, repeats are 409. Exactly one of outTradeNo/orderId is required; order details are authoritative, amount/number stay null until issuance, and missing fields fail first.

## Consequences

Foreign trades cannot be enumerated and contract invoice details cannot be re-keyed.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/billing.ts:312`, `mock/handlers/mlops/billing.ts:313`, `mock/handlers/mlops/billing.ts:314`, `mock/handlers/mlops/billing.ts:315`, `mock/handlers/mlops/billing.ts:316`, `mock/handlers/mlops/billing.ts:336`, `mock/handlers/mlops/billing.ts:337`, `mock/handlers/mlops/billing.ts:338`, `mock/handlers/mlops/billing.ts:352`, `mock/handlers/mlops/billing.ts:381`

```text
// Mirrors src/modules/invoicing: orgId via ?orgId= (resolveOrg query wins, body
// accepted); trade lookup by globally-unique out_trade_no where a foreign-org
// trade is the SAME 404 as a missing one (no existence leak); only 'confirmed'
// trades are invoicable; a repeat request hits the UNIQUE (out_trade_no) backstop
// → 409. amountCents/invoiceNumber stay null until the (human) back office issues.
// requestInvoiceSchema (13-S4): exactly one of outTradeNo (trade side —
// caller supplies title fields) / orderId (contract side — the order's
// recorded invoicing details are authoritative, re-keying rejected).
// Nonexistent, foreign, or non-invoiceable — the same 404 (no leak).
// Zod-first parity (requestInvoiceSchema): missing fields → 400 INVALID_ARGUMENT
```
