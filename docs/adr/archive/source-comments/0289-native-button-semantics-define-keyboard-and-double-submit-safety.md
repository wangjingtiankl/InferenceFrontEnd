---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0289-native-button-semantics-define-keyboard-and-double-submit-safety.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2bdde6b3c46504022beed3f7d009def6b49f3298425a3ea6c2304488f454e9cc
---

# Frontend ADR-0289: Native button semantics define keyboard and double-submit safety

## Context

The confirmation button must support keyboard users and prevent repeated destructive requests.

## Decision

Use a native submit button for Enter, Space, and assistive semantics, and disable it whenever the gate is incomplete or a mutation is pending.

## Consequences

Keyboard operation matches platform behavior and the backend receives one submission.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/confirm-dialog.tsx:131`, `src/components/ui/confirm-dialog.tsx:132`, `src/components/ui/confirm-dialog.tsx:133`, `src/components/ui/confirm-dialog.tsx:134`, `src/components/ui/confirm-dialog.tsx:135`

```text
// Enter confirms when focus is inside the dialog (the Tab trap lives
// in Modal) — but elements that activate on Enter natively (buttons,
// links, summary, submit-type inputs) keep their own click, so a
// focused Cancel still cancels. `canConfirm` carries the token gate:
// Enter must NOT be a way around typing the phrase.
```
