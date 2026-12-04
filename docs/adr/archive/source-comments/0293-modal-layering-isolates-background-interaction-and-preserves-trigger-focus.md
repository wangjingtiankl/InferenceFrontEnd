---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0293-modal-layering-isolates-background-interaction-and-preserves-trigger-focus.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c5d0874468e499e6f30a5bb2a9ad620756bca2639eaf1ae30a19d347a32a045f
---

# Frontend ADR-0293: Modal layering isolates background interaction and preserves trigger focus

## Context

Dialog content must trap interaction without hiding the element that opened it from accessibility APIs.

## Decision

Put the overlay and focus trap in separate PORTAL layers, keep the main root aria-hidden, and make only the backdrop pointer-active so the trigger remains accessible.

## Consequences

Background content is inert to pointers but still available as the focus-return target.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/modal.tsx:3`, `src/components/ui/modal.tsx:4`, `src/components/ui/modal.tsx:14`, `src/components/ui/modal.tsx:15`

```text
// The single overlay mechanism for console dialogs (ConfirmDialog,
// DemoVideoModal, CommandPalette all render through this).
// .focus() on a detached or display:none element silently no-ops — verify the
// target can actually take focus before restoring to it.
```
