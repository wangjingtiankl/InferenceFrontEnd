---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0172-hub-import-returns-a-complete-multi-part-result.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d5c5dbf29367b786c3da23fc789461f801cbae3157925a489e7e74ceb787a196
---

# Frontend ADR-0172: Hub import returns a complete multi-part result

## Context

HubImportResult refines an all-optional generated schema and the current hub-only import route.

## Decision

Require the model, version, and detection fields the import card dereferences, and return the entire post-envelope payload.

## Consequences

No sibling is dropped and the retired pin-to-storage flow is not represented as current behavior.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:278`, `src/types/api.ts:279`, `src/types/api.ts:282`, `src/types/api.ts:283`, `src/types/api.ts:284`

```text
// Hub import (ADR-0026) — POST /hub-import/models is the module's only route
// since ADR-0051 retired pin-to-storage (weights stay hub-referenced).
// Hand-refined: generated HubImportResult marks every field optional; the import
// card dereferences result.model.id / result.version.source — version/detection
// take the console's refined shapes, not the schema's.
```
