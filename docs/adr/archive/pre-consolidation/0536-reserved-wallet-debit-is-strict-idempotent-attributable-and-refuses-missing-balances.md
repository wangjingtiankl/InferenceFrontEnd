---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0536-reserved-wallet-debit-is-strict-idempotent-attributable-and-refuses-missing-balances.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5b80d51980a6cd81448f25d547e6200c63d8ab04aa3a7b8e2a26c662235ecd92
---

# Frontend ADR-0536: Reserved wallet debit is strict, idempotent, attributable, and refuses missing balances

## Context

reserved_endpoint debit gates row creation.

## Decision

Tier price debits pooled balance before create and attributes project when present, with stable server key. Missing balance is 404, insufficient is 409; refusal changes neither balance nor ledger. Already-billed replay succeeds without debit/funds check and no zero balance is auto-created.

## Consequences

Purchases cannot be free/partial and retries are idempotent.

See [archived source comments](archive/source-comments/0536-reserved-wallet-debit-is-strict-idempotent-attributable-and-refuses-missing-balances.md).
