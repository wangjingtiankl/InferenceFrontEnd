---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0460-training-memoized-empty-collections-use-stable-module-identities.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 710d0474634be86cb60d2f6bcfb15c745b4c6fc8726a5541ec921da524452697
---

# Frontend ADR-0460: Training memoized empty collections use stable module identities

## Context

useJobForm and useJobsList default missing collections to empty arrays.

## Decision

Create module-level empty arrays for memoized defaults instead of allocating [] on each render.

## Consequences

Dependent memoization does not invalidate solely because a missing collection produced a fresh array.

See [archived source comments](archive/source-comments/0460-training-memoized-empty-collections-use-stable-module-identities.md).
