---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0461-training-list-state-probes-preserve-explicit-empty-and-error-states.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8d99953734fe46300d23a88e3ad47c32fa9ea7cedd936b3ec30354c519da2837
---

# Frontend ADR-0461: Training list state probes preserve explicit empty and error states

## Context

useJobsList derives display state from filtered data and query status.

## Decision

Probe explicit empty, error, and populated states separately rather than collapsing every zero-length result into no data.

## Consequences

Users can distinguish a genuinely empty filter from a failed or not-yet-loaded query.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/useJobsList.ts:14`, `src/pages/training/useJobsList.ts:33`, `src/pages/training/useJobsList.ts:34`, `src/pages/training/useJobsList.ts:35`

```text
// ACTIVE(7) ∪ TERMINAL(3) is the full 10-state wire union — one probe per state.
// The per-state probe block (probes + poll policy + page fallback + the
// isPolling gate) is shared with the deployments list —
// src/components/useStateCountProbes.ts owns it.
```
