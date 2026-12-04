---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0194-product-invoices-own-their-route-and-trade-identity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 20138a5b0deabb0734c2c07e8c23da8fecf2f6fd366123ee70f1572347e5bc06
---

# Frontend ADR-0194: Product invoices own their route and trade identity

## Context

The invoice resource distinguishes product invoice requests from framework provider invoices.

## Decision

Use the product route with query org scoping, submit the outTradeNo trade path, preserve XOR trade identifiers, keep amount and invoice number null until back-office issuance, and retain documented error semantics.

## Consequences

Invoice requests cannot collide with framework provider-invoice URLs or invent issued invoice facts.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/invoices.ts:2`, `src/lib/resources/invoices.ts:3`, `src/lib/resources/invoices.ts:4`, `src/lib/resources/invoices.ts:5`, `src/lib/resources/invoices.ts:6`, `src/lib/resources/invoices.ts:8`, `src/lib/resources/invoices.ts:9`, `src/lib/resources/invoices.ts:10`, `src/lib/resources/invoices.ts:16`, `src/lib/resources/invoices.ts:44`

```text
// Product-owned `invoicing` module routes (deliberately NOT /billing/invoices —
// the framework @saaskit/module-billing owns that URL for its provider-invoice
// listing). These are product routes with no :id/:orgId path params, so
// apiFetch's `orgId` query option IS the right call here (unlike
// src/lib/resources/members.ts, whose orgId travels in the PATH).
// schemas). The spec's RequestInvoiceInput is all-optional (outTradeNo XOR
// orderId) — the console only ever submits the trade path (outTradeNo +
// titleType + title).
/** One billing_invoice_ledger row. `outTradeNo`/`orderId` are XOR on the wire —
 *  `amountCents`/`invoiceNumber` stay null until the human back office issues. */
/** POST /billing/invoice-requests → the created `requested` row. Errors:
 *  404 invoicing.TRADE_NOT_FOUND (nonexistent OR another org's trade — same
 *  code, no existence leak), 400 invoicing.TRADE_NOT_CONFIRMED (trade not
 *  settled), 409 invoicing.INVOICE_ALREADY_REQUESTED, 400 core.INVALID_ARGUMENT
 *  (Zod: company title without taxId, invalid titleType). */
```
