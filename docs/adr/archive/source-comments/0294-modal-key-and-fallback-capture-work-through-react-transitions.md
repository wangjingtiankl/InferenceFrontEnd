---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0294-modal-key-and-fallback-capture-work-through-react-transitions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e6342b646e7f3ed5913ce35fb193517bab3c480af3577d119196acc25f84ba17
---

# Frontend ADR-0294: Modal key and fallback capture work through React transitions

## Context

Close callbacks and focus targets can be replaced by a parent render.

## Decision

Render children when open, bind a stable onClose callback to the current handler, and pass a function fallback that reads triggerRef at close time.

## Consequences

Closing is safe even if the trigger detached after opening and no stale callback is captured.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/modal.tsx:38`, `src/components/ui/modal.tsx:43`

```text
/**
   * Fallback restore target — focus returns to the element focused at open; this
   * ref is used only when that element is detached/hidden (or never focused).
   */
/**
   * Extra key handling while open (e.g. Enter-to-confirm). Runs before the
   * built-in Escape/Tab handling; call e.preventDefault() to suppress those.
   */
```
