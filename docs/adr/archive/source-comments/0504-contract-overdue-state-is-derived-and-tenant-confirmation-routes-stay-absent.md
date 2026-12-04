---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0504-contract-overdue-state-is-derived-and-tenant-confirmation-routes-stay-absent.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4cb6f3f558b55d77bcee7b7fcd42f06a508613396f9bd2336689d273ecfd6d3d
---

# Frontend ADR-0504: Contract overdue state is derived and tenant confirmation routes stay absent

## Context

Tenant contracts expose orders/balances/entries; confirm/receipt are operator admin routes.

## Decision

overdue is computed for confirmed terms orders past interval and balance is overdue when any such order exists. Production uses the settlement ledger; the mock approximates createdAt plus periodDays. No tenant confirm/receipt path is mounted.

## Consequences

The flag is consistent without an invalid write surface; approximation is bounded to seeded timelines.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/contracts.ts:1`, `mock/handlers/mlops/contracts.ts:10`, `mock/handlers/mlops/contracts.ts:11`, `mock/handlers/mlops/contracts.ts:12`, `mock/handlers/mlops/contracts.ts:25`, `mock/handlers/mlops/contracts.ts:33`, `mock/handlers/mlops/contracts.ts:34`, `mock/handlers/mlops/contracts.ts:35`, `mock/handlers/mlops/contracts.ts:36`

```text
// Contract settlement (ADR-0030) — orders, balances, entries + the wire
// `overdue` is a computed read-surface flag (never stored): a confirmed TERMS
// order past its settlement interval. The real service keys it off the
// settlement ledger; the mock approximates from createdAt + periodDays.
/** Balance `overdue` mirrors isOrgTermsOverdue — any confirmed terms order past interval. */
// Wire parity with src/modules/contract-settlement: orders draft→confirmed→
// settled/cancelled; confirm/receipt are operator-only /admin routes (never
// edge-proxied, not part of the tenant contract — RC blocker 2026-09-27), so
// the mock serves no tenant path for them; `overdue` is computed, never stored.
```
