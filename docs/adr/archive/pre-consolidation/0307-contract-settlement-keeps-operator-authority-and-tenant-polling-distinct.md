---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0307-contract-settlement-keeps-operator-authority-and-tenant-polling-distinct.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 67935cfedb95ad0f4ccef35d71f27303a5abb48a77fcf0a5a3ae234d7b869fcb
---

# Frontend ADR-0307: Contract settlement keeps operator authority and tenant polling distinct

## Context

The contracts page presents the order-to-prepaid-balance-to-drawdown path for tenants. Confirmation, receipt registration, and invoicing authority remain operator or backend concerns, while tenant checkout returns and invoice applications re-enter this page.

## Decision

Checkout success or cancellation only nudges the existing polling flow. Invoice requests use the contract recorded invoicing details and send only the order id. Non-terminal orders and their balance projections poll because operator actions can change them outside the session; balances also refocus independently, and one prefix invalidation refreshes balance plus entries. Money-flow return targets use the shared safe allowlist, while a missing legacy credit kind retains the old topup label.

## Consequences

Tenants must not be given admin-only controls or asked to re-key authoritative invoice data. Polling and invalidation must tolerate independently changing wallet and order state, and older backends without credit-kind discrimination must not have grants or contract receipts mislabeled as topups.

See [archived source comments](archive/source-comments/0307-contract-settlement-keeps-operator-authority-and-tenant-polling-distinct.md).
