---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0216-command-palette-clamps-selection-during-render-and-restores-the-visible-trigger.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d6a1fa8a04d3a8cb442b113fbb77e63e27b2e761842e2d2180fa2cf953574832
---

# Frontend ADR-0216: Command palette clamps selection during render and restores the visible trigger

## Context

Filtering can invalidate the active index, and the trigger changes between a compact pill and a mobile icon.

## Decision

Clamp the active index in the same render as the filtered list. Expose the visible trigger through a getter for Modal cleanup.

## Consequences

No frame highlights a missing option, and focus returns to the control the user actually used.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/CommandPalette.tsx:157`, `src/components/CommandPalette.tsx:158`, `src/components/CommandPalette.tsx:159`, `src/components/CommandPalette.tsx:169`, `src/components/CommandPalette.tsx:170`, `src/components/CommandPalette.tsx:171`, `src/components/CommandPalette.tsx:172`

```text
// clamp activeIdx — the highlight never points past the filtered list.
// Adjusting during render keeps the clamp in the same commit as the list
// change, instead of a render where the highlight is briefly out of range.
// Modal restores focus to the element focused at open; this ref is only its
// fallback when that element is gone. It must resolve to whichever trigger is
// actually visible at close time (sm+ pill vs <sm icon), so it's a getter
// over both refs — Modal only ever reads `.current`, once, at cleanup.
```
