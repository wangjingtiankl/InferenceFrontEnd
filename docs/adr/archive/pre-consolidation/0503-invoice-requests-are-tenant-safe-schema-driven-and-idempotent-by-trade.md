---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0503-invoice-requests-are-tenant-safe-schema-driven-and-idempotent-by-trade.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9a39e2c1f422cd8f0300a404eec990cc3502b718ae8340a472b8020cb37f0e64
---

# Frontend ADR-0503: Invoice requests are tenant-safe, schema-driven, and idempotent by trade

## Context

Invoices reference a topup trade or contract order.

## Decision

Query orgId wins over body. Missing/foreign/non-invoiceable trades share 404, only confirmed trades qualify, repeats are 409. Exactly one of outTradeNo/orderId is required; order details are authoritative, amount/number stay null until issuance, and missing fields fail first.

## Consequences

Foreign trades cannot be enumerated and contract invoice details cannot be re-keyed.

See [archived source comments](archive/source-comments/0503-invoice-requests-are-tenant-safe-schema-driven-and-idempotent-by-trade.md).
