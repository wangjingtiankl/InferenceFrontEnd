---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0504-contract-overdue-state-is-derived-and-tenant-confirmation-routes-stay-absent.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2b772ad98f4db2f77b8b32eded853c0e0af5ed2d49b551c1129f196258224099
---

# Frontend ADR-0504: Contract overdue state is derived and tenant confirmation routes stay absent

## Context

Tenant contracts expose orders/balances/entries; confirm/receipt are operator admin routes.

## Decision

overdue is computed for confirmed terms orders past interval and balance is overdue when any such order exists. Production uses the settlement ledger; the mock approximates createdAt plus periodDays. No tenant confirm/receipt path is mounted.

## Consequences

The flag is consistent without an invalid write surface; approximation is bounded to seeded timelines.

See [archived source comments](archive/source-comments/0504-contract-overdue-state-is-derived-and-tenant-confirmation-routes-stay-absent.md).
