---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0541-cold-start-estimates-duplicate-state-gates-deliberately-and-recompute-ready-time-at-read.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 945fe5bb0b21705aaf4b6e5b1189d0b0b8e7c596800a91508c55775c9347d00f
---

# Frontend ADR-0541: Cold-start estimates duplicate state gates deliberately and recompute ready time at read

## Context

Mock cannot reuse console runtime state set because it must stay src-decoupled.

## Decision

Local warming list mirrors backend. Estimate is non-null only in creating/provisioning/loading/cold_starting and only measured window crosses. estimatedReadyAt is updatedAt+p90 at read; below-floor has no percentile/ETA.

## Consequences

Live wake shows future ETA and duplicate state knowledge is explicit.

See [archived source comments](archive/source-comments/0541-cold-start-estimates-duplicate-state-gates-deliberately-and-recompute-ready-time-at-read.md).
