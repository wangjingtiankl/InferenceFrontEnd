---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0099-honest-dataset-row-counts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7fc9a259d13d854cf19f3794814327547afcb01fb8b17a5eeed556a9a689cee9
---

# Frontend ADR-0099: Honest dataset row counts

## Context

Dataset rows and downstream evaluation counts depend on what can actually be measured from an uploaded text file.

## Decision

Return zero for unknown or unsupported row counts and count only meaningful non-empty records for supported text formats.

## Consequences

The UI does not claim phantom rows or evaluation work, and unsupported formats fail honestly rather than inheriting a hardcoded count.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/dataset-rows.test.ts:4`, `src/lib/dataset-rows.test.ts:5`

```text
// Regression guard for the dogfood finding: a dataset created with no data
// must not claim rows it doesn't have (the form used to hardcode 100).
```

### `src/lib/dataset-rows.ts:3`

```text
/** Rows actually present in an uploaded text file (jsonl = non-empty lines;
 *  csv = non-empty lines minus the header row). Binary/remote formats can't
 *  be counted client-side → 0 (honest "unknown" — eval rejects 0-row
 *  datasets instead of running against a phantom count). */
```
