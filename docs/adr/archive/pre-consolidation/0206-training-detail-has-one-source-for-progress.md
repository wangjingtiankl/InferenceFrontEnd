---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0206-training-detail-has-one-source-for-progress.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ce734c4f4f7021aaafd4f231bcb6b6411c992d0abc97d34ba4fa681ff6e42dde
---

# Frontend ADR-0206: Training detail has one source for progress

## Context

The training resource defines list totals, exact detail payload, and state-count cache keys.

## Decision

Return exactly {job} from detail, read progress from observability, leave mock-only viewer siblings untyped, and keep stateTotal distinct by key shape while remaining under the jobs prefix.

## Consequences

Production wire assertions cannot be weakened by mock-only fields and per-state probes cannot collide with filtered job lists.

See [archived source comments](archive/source-comments/0206-training-detail-has-one-source-for-progress.md).
