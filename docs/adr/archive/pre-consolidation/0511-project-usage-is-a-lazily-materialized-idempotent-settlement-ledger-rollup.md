---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0511-project-usage-is-a-lazily-materialized-idempotent-settlement-ledger-rollup.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d694fb4c7a5908c8861481730c2b658d47b9474231a45e1aad937129fea6a3f5
---

# Frontend ADR-0511: Project usage is a lazily materialized, idempotent settlement-ledger rollup

## Context

Projects attribute inference, terminal training, completed eval and reserved spend; storage stays org-level.

## Decision

Foreign is 404 and archived refuses new attribution/packaging with 409 but remains readable. One active-project gate stamps workloads. Debits mint once with deterministic keys; only terminal workloads mint so accruing work is not under-frozen. Four meters foot to lines, labels re-resolve, deleted entities fall back to ids.

## Consequences

Usage has production ledger shape without double billing and exports survive source deletion.

See [archived source comments](archive/source-comments/0511-project-usage-is-a-lazily-materialized-idempotent-settlement-ledger-rollup.md).
