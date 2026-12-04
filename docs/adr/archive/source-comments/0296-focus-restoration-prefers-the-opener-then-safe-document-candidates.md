---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0296-focus-restoration-prefers-the-opener-then-safe-document-candidates.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9ff2f305a346f452657a4eb4bb1a24bc75005dd9ef0c4ab71ed32b678a547a60
---

# Frontend ADR-0296: Focus restoration prefers the opener, then safe document candidates

## Context

Restoring focus to a removed trigger would fail and blind keyboard users.

## Decision

Check trigger isConnected, then a viable current-active element, then header/footer safe defaults; let browser body fallback stand when none exists.

## Consequences

Focus returns predictably without scrolling or landing on a detached node.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/modal.tsx:135`, `src/components/ui/modal.tsx:136`, `src/components/ui/modal.tsx:137`, `src/components/ui/modal.tsx:138`

```text
// The element focused at open wins — it is the trigger the user actually
// activated. restoreFocusRef is only a fallback for when that element is
// gone (detached/hidden) or was never meaningful (body — e.g. the dialog
// was opened via keyboard shortcut with nothing focused).
```
