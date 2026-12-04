---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0448-project-usage-reconciles-allocation-and-actual-consumption.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8dcd49594ce76a31ca7080e26811d526d43bfac864638790e0b05c6b99dffc10
---

# Frontend ADR-0448: Project usage reconciles allocation and actual consumption

## Context

UsageCard summarizes a project’s accelerator usage.

## Decision

Reconcile reported allocation with actual consumption rather than treating an allocation ceiling as spent usage.

## Consequences

Project summaries distinguish reserved capacity from consumed capacity.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/projects/UsageCard.tsx:15`

```text
/**
 * gh #199 slice B1 — the project bill card: rollup rollup + the spend lines
 * behind it + the white-label statement export (the reconciliation doc the
 * studio hands its client; lines always foot to the rollup numbers).
 */
```
