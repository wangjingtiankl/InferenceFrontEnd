---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0502-mock-checkout-settlement-is-immediate-idempotent-and-returns-to-safe-relative-urls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7eb7b234834be2f6ffb76cc61c9e600f8bd4684c4223600a4b226a58fd71b10c
---

# Frontend ADR-0502: Mock checkout settlement is immediate, idempotent, and returns to safe relative URLs

## Context

No Alipay provider exists, but wallet and prepaid-order return flows must work.

## Decision

Topup and order checkout create confirmed trades and apply credits/receipts/order settlement in-call. Wallet funding is kind topup, order receipts are kind order-payment, and grants remain distinct. Topup is bounded 1000..5_000_000; contract checkout uses server order amount, PREPAY-only and draft-only. Credits are idempotent and return URLs are relative allowlisted paths.

## Consequences

First poll sees the balance, retries cannot double-credit, paid funding provenance stays distinguishable from grants, and no external redirect is needed.

See [archived source comments](archive/source-comments/0502-mock-checkout-settlement-is-immediate-idempotent-and-returns-to-safe-relative-urls.md).
