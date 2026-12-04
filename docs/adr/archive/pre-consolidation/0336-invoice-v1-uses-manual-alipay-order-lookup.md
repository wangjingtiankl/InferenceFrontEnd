---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0336-invoice-v1-uses-manual-alipay-order-lookup.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0a63aeb0db4fbb11f0ecc776d7d254ab9c162b4eda634fed6d9e5bd1379f9567
---

# Frontend ADR-0336: Invoice v1 uses manual Alipay order lookup

## Context

The billing API has no transaction-history endpoint, so the invoice request flow starts from the merchant order number shown in Alipay.

## Decision

Accept out_trade_no as the v1 lookup credential, let operators backfill amount and invoice number, and display whichever of out_trade_no or orderId the wire provides.

## Consequences

The console does not invent transaction history, and unavailable operator-filled values remain visibly absent.

See [archived source comments](archive/source-comments/0336-invoice-v1-uses-manual-alipay-order-lookup.md).
