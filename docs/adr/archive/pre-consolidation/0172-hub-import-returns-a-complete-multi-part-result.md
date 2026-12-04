---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0172-hub-import-returns-a-complete-multi-part-result.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 26d8a62c16a9699b8e08aa0b668a3eaa3d06bcd0e35deac80d25d0150941614b
---

# Frontend ADR-0172: Hub import returns a complete multi-part result

## Context

HubImportResult refines an all-optional generated schema and the current hub-only import route.

## Decision

Require the model, version, and detection fields the import card dereferences, and return the entire post-envelope payload.

## Consequences

No sibling is dropped and the retired pin-to-storage flow is not represented as current behavior.

See [archived source comments](archive/source-comments/0172-hub-import-returns-a-complete-multi-part-result.md).
