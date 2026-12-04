---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0300-polling-ownership-and-list-error-preservation-are-explicit-test-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0bb42b82032d80b66b2ca26d88de1ff0afdcfc39705a0e9db3df624f2f77829c
---

# Frontend ADR-0300: Polling ownership and list-error preservation are explicit test contracts

## Context

Counts and list rows may come from different resource endpoints but share query policy.

## Decision

Drive background polling from the polling resource, exclude the online-only list resource, and keep row data and query error state separate.

## Consequences

Heads-up counts refresh independently without invalidating list presentation or turning a partial list failure into an empty list.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/useStateCountProbes.test.tsx:84`, `src/components/useStateCountProbes.test.tsx:123`, `src/components/useStateCountProbes.test.tsx:124`, `src/components/useStateCountProbes.test.tsx:149`, `src/components/useStateCountProbes.test.tsx:166`, `src/components/useStateCountProbes.test.tsx:167`, `src/components/useStateCountProbes.test.tsx:180`, `src/components/useStateCountProbes.test.tsx:181`

```text
// Unmount FIRST: a still-mounted hook keeps its org-scoped queries alive.
// The page shows nothing, yet the org holds 2 queued jobs the page cannot
// see — the probes poll on their own and the counts read the probe.
// Still the transient page fallback, not a settled 0.
// The error carries last-good data → the branch stays false → no loop,
// and the count keeps the probe's last-good total, not the page fallback.
// The rows say active, but the list itself failed → idle, and the probes
// settle (nothing outstanding, no probe error).
```

### `src/components/useStateCountProbes.ts:57`, `src/components/useStateCountProbes.ts:58`, `src/components/useStateCountProbes.ts:59`, `src/components/useStateCountProbes.ts:71`, `src/components/useStateCountProbes.ts:72`, `src/components/useStateCountProbes.ts:73`, `src/components/useStateCountProbes.ts:74`, `src/components/useStateCountProbes.ts:75`, `src/components/useStateCountProbes.ts:76`

```text
// The page shows active rows → LIVE. A failed main list never reads as LIVE:
// its rows are last-good data, not a cadence the list still stands behind
// (the guard the training side carried first; Eval.tsx gates the same way).
// Poll while the page shows active rows OR any pollable-state probe
// still reports a nonzero total — a filtered/short page can't see
// off-page actives, so probes drive themselves. A probe that failed
// before producing data keeps retrying at this cadence so its
// page-count fallback stays transient instead of reading as an
// authoritative 0.
```
