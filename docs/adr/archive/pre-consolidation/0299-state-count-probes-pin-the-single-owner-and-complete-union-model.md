---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0299-state-count-probes-pin-the-single-owner-and-complete-union-model.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fe4ec1d8eaa7f39513df043bcfde2fd83d8918d06af13b752b247b4d6e8377d5
---

# Frontend ADR-0299: State-count probes pin the single-owner and complete-union model

## Context

The re-render probes guard that online-list work lives in TanStack Query while Zustand owns only filters.

## Decision

Treat STATE_COUNT_KEYS as the full query-state union, keep filters in the owner store, assert store/cache snapshots have zero state fields, and assert mutation bridges and initial loads cause zero Zustand state renders.

## Consequences

Online resource counts cannot drift back into duplicate local component state.

See [archived source comments](archive/source-comments/0299-state-count-probes-pin-the-single-owner-and-complete-union-model.md).
