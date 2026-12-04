---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0333-partial-deployment-windows-understate-inference-line-sums.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d4a8123124ad9435d32a285b1e6bcaf831d3fc82c1bf4f09d1107a43d7416ec9
---

# Frontend ADR-0333: Partial deployment windows understate inference line sums

## Context

A requested billing window can begin before the deployment marker represented by the line feed.

## Decision

Mark such windows partial and treat their line sum as an understatement of the aggregate for that span.

## Consequences

The UI must not present a partial line sum as a complete usage total.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useInferenceLines.ts:26`, `src/pages/billing/useInferenceLines.ts:134`, `src/pages/billing/useInferenceLines.ts:135`

```text
/** The table's deploy marker: a window starting before it is PARTIAL. */
// The table's deploy marker: a window starting before it is PARTIAL — the
// line sum understates the usage aggregate for that span (documented gap).
```
