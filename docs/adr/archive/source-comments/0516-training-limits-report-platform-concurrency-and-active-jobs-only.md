---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0516-training-limits-report-platform-concurrency-and-active-jobs-only.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0a3a1fd826a18f667c62f5cb3d25216e4385b6491dc3580e466d282249b2d92b
---

# Frontend ADR-0516: Training limits report platform concurrency and active jobs only

## Context

Per-plan tiers and entitlement flags are retired.

## Decision

Return one TRAINING_CONCURRENCY_LIMIT and count active-state jobs using the mapper set.

## Consequences

The UI reads one ceiling and no retired entitlements.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/training.ts:199`, `mock/handlers/mlops/training.ts:200`, `mock/handlers/mlops/training.ts:201`, `mock/handlers/mlops/training.ts:202`

```text
// GET /training/limits — mirrors backend: the single platform concurrency
// ceiling (TRAINING_CONCURRENCY_LIMIT), running = active-state jobs (same
// set as mappers.ts ACTIVE_JOB_STATES). The per-plan tier map and the
// entitlement flags this used to carry are retired (ADR-0036).
```
