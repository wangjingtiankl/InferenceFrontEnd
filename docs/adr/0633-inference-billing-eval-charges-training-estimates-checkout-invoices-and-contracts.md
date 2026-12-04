---
status: accepted
date: 2026-12-04
consolidates:
  - "0499"
  - "0500"
  - "0501"
  - "0502"
  - "0503"
  - "0504"
---

# Frontend ADR-0633: Inference billing, eval charges, training estimates, checkout, invoices, and contracts

## Context

This domain record consolidates ADR-0499 through ADR-0504. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0499 — Inference billing lines use snapshot-bound keyset pagination.** ULID line ids provide keyset order and snapshotTime bounds billed_at. linesAvailableFrom marks retained history; earlier windows are partial.
- **ADR-0500 — Evaluation billing exposes completed and partially charged failed runs.** Completed runs have a charge id; failed runs expose paid amount with id null and partiallyCharged true. Rate, source cost and card are omitted.
- **ADR-0501 — Training estimation uses a bounded mock machine heuristic behind a price-only wire.** The mock picks the smallest catalog card fitting the base, with QLoRA as 4-bit, but publishes no card facts.
- **ADR-0502 — Mock checkout settlement is immediate, idempotent, and returns to safe relative URLs.** Topup and order checkout create confirmed trades and apply credits/receipts/order settlement in-call. Wallet funding is kind topup, order receipts are kind order-payment, and grants remain distinct. Topup is bounded 1000..5_000_000; contract checkout uses server order amount, PREPAY-only and draft-only. Credits are idempotent and return URLs are relative allowlisted paths.
- **ADR-0503 — Invoice requests are tenant-safe, schema-driven, and idempotent by trade.** Query orgId wins over body. Missing/foreign/non-invoiceable trades share 404, only confirmed trades qualify, repeats are 409. Exactly one of outTradeNo/orderId is required; order details are authoritative, amount/number stay null until issuance, and missing fields fail first.
- **ADR-0504 — Contract overdue state is derived and tenant confirmation routes stay absent.** overdue is computed for confirmed terms orders past interval and balance is overdue when any such order exists. Production uses the settlement ledger; the mock approximates createdAt plus periodDays. No tenant confirm/receipt path is mounted.

## Consequences

- **ADR-0499:** Mid-walk commits cannot hide and incomplete sums are labeled. See [archived source comments](archive/source-comments/0499-inference-billing-lines-use-snapshot-bound-keyset-pagination.md).
- **ADR-0500:** The UI shows partial charges without inventing line items or leaking cost basis. See [archived source comments](archive/source-comments/0500-evaluation-billing-exposes-completed-and-partially-charged-failed-runs.md).
- **ADR-0501:** Mock estimates work without becoming an authoritative sizing engine. See [archived source comments](archive/source-comments/0501-training-estimation-uses-a-bounded-mock-machine-heuristic-behind-a-price-only-wire.md).
- **ADR-0502:** First poll sees the balance, retries cannot double-credit, paid funding provenance stays distinguishable from grants, and no external redirect is needed. See [archived source comments](archive/source-comments/0502-mock-checkout-settlement-is-immediate-idempotent-and-returns-to-safe-relative-urls.md).
- **ADR-0503:** Foreign trades cannot be enumerated and contract invoice details cannot be re-keyed. See [archived source comments](archive/source-comments/0503-invoice-requests-are-tenant-safe-schema-driven-and-idempotent-by-trade.md).
- **ADR-0504:** The flag is consistent without an invalid write surface; approximation is bounded to seeded timelines. See [archived source comments](archive/source-comments/0504-contract-overdue-state-is-derived-and-tenant-confirmation-routes-stay-absent.md).

## Sources

- [ADR-0499 — Inference billing lines use snapshot-bound keyset pagination](archive/pre-consolidation/0499-inference-billing-lines-use-snapshot-bound-keyset-pagination.md)
- [ADR-0500 — Evaluation billing exposes completed and partially charged failed runs](archive/pre-consolidation/0500-evaluation-billing-exposes-completed-and-partially-charged-failed-runs.md)
- [ADR-0501 — Training estimation uses a bounded mock machine heuristic behind a price-only wire](archive/pre-consolidation/0501-training-estimation-uses-a-bounded-mock-machine-heuristic-behind-a-price-only-wire.md)
- [ADR-0502 — Mock checkout settlement is immediate, idempotent, and returns to safe relative URLs](archive/pre-consolidation/0502-mock-checkout-settlement-is-immediate-idempotent-and-returns-to-safe-relative-urls.md)
- [ADR-0503 — Invoice requests are tenant-safe, schema-driven, and idempotent by trade](archive/pre-consolidation/0503-invoice-requests-are-tenant-safe-schema-driven-and-idempotent-by-trade.md)
- [ADR-0504 — Contract overdue state is derived and tenant confirmation routes stay absent](archive/pre-consolidation/0504-contract-overdue-state-is-derived-and-tenant-confirmation-routes-stay-absent.md)
