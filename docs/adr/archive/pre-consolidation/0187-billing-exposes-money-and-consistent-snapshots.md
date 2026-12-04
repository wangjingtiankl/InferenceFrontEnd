---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0187-billing-exposes-money-and-consistent-snapshots.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: de89f7b2c4aa4798133a8d05c5e02b3197717638fc66f552664600a54ce126b2
---

# Frontend ADR-0187: Billing exposes money and consistent snapshots

## Context

The billing resource covers storage usage, inference lines, eval charges, training estimates, and wallet top-up.

## Decision

Read settled money rather than card-seconds, tolerate the documented estimate wrapper, keep balance ownership in contracts, replay cursor plus snapshotTime for inference pages, price only the training job, and enforce server-owned top-up bounds.

## Consequences

Tenant billing cannot expose machine economics or mix pages from different snapshots, and the wallet has one funding path.

See [archived source comments](archive/source-comments/0187-billing-exposes-money-and-consistent-snapshots.md).
