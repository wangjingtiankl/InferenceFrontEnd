---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0461-training-list-state-probes-preserve-explicit-empty-and-error-states.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2a9dd3f81c1d9d1432224a033a7c6c15b66ece32da7f5631abe60e168d1b1b85
---

# Frontend ADR-0461: Training list state probes preserve explicit empty and error states

## Context

useJobsList derives display state from filtered data and query status.

## Decision

Probe explicit empty, error, and populated states separately rather than collapsing every zero-length result into no data.

## Consequences

Users can distinguish a genuinely empty filter from a failed or not-yet-loaded query.

See [archived source comments](archive/source-comments/0461-training-list-state-probes-preserve-explicit-empty-and-error-states.md).
