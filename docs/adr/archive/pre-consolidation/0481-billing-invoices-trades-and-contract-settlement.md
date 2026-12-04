---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0481-billing-invoices-trades-and-contract-settlement.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 17712c01fd52983c7da14836a6c59ac5f7c2fecbb1355a396adf0e373f70e95e
---

# Frontend ADR-0481: Billing invoices trades and contract settlement

## Context

Billing and contract seeds cover keyset usage lines, grants, invoices, trades, orders, receipts, and pooled balances.

## Decision

Only confirmed globally unique trades can be invoiced, and unknown or foreign trades share 404. Invoices start requested and back-office fields remain null. Contract orders confirm to terms or settle prepaid with a synthetic receipt; overdue is derived, not stored. Receipts are the only pooled-credit driver and are idempotent. Credit kind distinguishes top-up, order payment, and grant; operator-only confirmation and licence routes are not exposed to tenants.

## Consequences

Financial state remains reconcilable, demo error paths stay reachable, and tenant routes cannot perform operator actions.

See [archived source comments](archive/source-comments/0481-billing-invoices-trades-and-contract-settlement.md).
