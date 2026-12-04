---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0158-apierror-uses-a-flattened-envelope.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 38811ca05756351436704cf22dd19e7dca3914ba9a191ce6811daf82c4381d83
---

# Frontend ADR-0158: ApiError uses a flattened envelope

## Context

ErrorEnvelope is the post-classification shape, not the raw nested backend body.

## Decision

Flatten code, message, and details after unwrapping; take status from HTTP and keep details unknown.

## Consequences

All error consumers receive one stable shape while the classifier retains ownership of wire dialects.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:18`, `src/types/api.ts:19`, `src/types/api.ts:20`

```text
// Hand-written: the wire schema is nested (`{ error: { code, message, details? } }`)
// while this is the flat shape classifyErrorBody hands ApiError after unwrapping —
// status comes from the HTTP response, details passes through as unknown.
```
