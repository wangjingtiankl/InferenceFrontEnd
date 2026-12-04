---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0259-engine-can-draw-before-localized-copy-is-ready.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ae86e77c94ae56e8daa5a1cea4bcaa49f1954a51309a4de8e8434f8c40d537f8
---

# Frontend ADR-0259: Engine can draw before localized copy is ready

## Context

Scene construction can run before i18n populates all strings.

## Decision

Fall back to empty strings when scene copy is unavailable.

## Consequences

Initial geometry and animation setup do not depend on translation initialization order.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/engine.ts:415`

```text
/** 没有文案时的兜底（引擎在 i18n 未就绪时也要能画）。 */
```
