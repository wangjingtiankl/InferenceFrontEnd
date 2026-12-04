---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0335-stable-empty-constants-preserve-memoized-derivations.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 55c96267c7fee058453171921790b077d3eacebaad377f6cdbdb912b62ede27f
---

# Frontend ADR-0335: Stable empty constants preserve memoized derivations

## Context

Inline empty arrays acquire a new identity on every render and invalidate dependent memoized calculations.

## Decision

Use module-level empty-array constants for absent query data.

## Consequences

Memoized line, model/version and probe-count derivations retain stable inputs and avoid render churn.

See [archived source comments](archive/source-comments/0335-stable-empty-constants-preserve-memoized-derivations.md).
