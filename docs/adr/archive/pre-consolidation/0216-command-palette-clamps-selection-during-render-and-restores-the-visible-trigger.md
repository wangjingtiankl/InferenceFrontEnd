---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0216-command-palette-clamps-selection-during-render-and-restores-the-visible-trigger.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b0c32bed8ff4fe625abd43f9e7bcb3f760316cd7ad6c843129977177b5c4a270
---

# Frontend ADR-0216: Command palette clamps selection during render and restores the visible trigger

## Context

Filtering can invalidate the active index, and the trigger changes between a compact pill and a mobile icon.

## Decision

Clamp the active index in the same render as the filtered list. Expose the visible trigger through a getter for Modal cleanup.

## Consequences

No frame highlights a missing option, and focus returns to the control the user actually used.

See [archived source comments](archive/source-comments/0216-command-palette-clamps-selection-during-render-and-restores-the-visible-trigger.md).
