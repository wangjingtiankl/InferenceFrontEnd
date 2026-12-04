---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0516-training-limits-report-platform-concurrency-and-active-jobs-only.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3a7173fc808bc38b80dd90b6a1701870924c410cbf39a46a8a8cbd5c0dcf9473
---

# Frontend ADR-0516: Training limits report platform concurrency and active jobs only

## Context

Per-plan tiers and entitlement flags are retired.

## Decision

Return one TRAINING_CONCURRENCY_LIMIT and count active-state jobs using the mapper set.

## Consequences

The UI reads one ceiling and no retired entitlements.

See [archived source comments](archive/source-comments/0516-training-limits-report-platform-concurrency-and-active-jobs-only.md).
