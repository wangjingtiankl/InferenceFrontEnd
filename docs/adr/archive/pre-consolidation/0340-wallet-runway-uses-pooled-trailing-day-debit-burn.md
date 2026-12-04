---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0340-wallet-runway-uses-pooled-trailing-day-debit-burn.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fa4e7b0ce5e4798165983cfd3f71a5762fe4bada438b9138ef12d328ebe227cb
---

# Frontend ADR-0340: Wallet runway uses pooled trailing-day debit burn

## Context

Retention guidance needs a spend-rate figure that covers every wallet consumer, not just the visible inference card.

## Decision

Calculate hours remaining from this balance ledger’s trailing-24-hour debits across inference, training, storage and eval; return no runway claim when burn is zero.

## Consequences

Runway reflects pooled spend and never turns zero observed burn into a misleading infinite number.

See [archived source comments](archive/source-comments/0340-wallet-runway-uses-pooled-trailing-day-debit-burn.md).
