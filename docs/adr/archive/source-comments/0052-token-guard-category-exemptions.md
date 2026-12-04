---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0052-token-guard-category-exemptions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f3cd85d1dfb47fa42672b2ff4a98924552460dcb8ec367be6ac6ea63fbe3d87c
---

# Frontend ADR-0052: Token-guard category exemptions

## Context

Some JSON and serialized values are legitimate payload, persistence or non-JSX output rather than JSX debt.

## Decision

Apply narrow per-category exemptions for canonical viewers, API serialization, localStorage and Playground output while requiring proper JSX display.

## Consequences

Broad exemptions hide real debt; narrow ones reject legitimate data handling.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-tokens.mjs:43`, `scripts/check-tokens.mjs:56`

```text
/**
 * Per-category exemptions — a hit on such a line is legal for that category.
 * `jsonStringify` only counts raw JSON in JSX; a payload/localStorage/pretty-print
 * use is not a violation.
 */
// Playground output pretty (non-JSX, via state) — allowed; display via <pre>{output}</pre> not direct JSX stringify
```
