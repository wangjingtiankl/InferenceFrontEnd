---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0295-modal-committed-refs-prevent-the-opening-render-from-controlling-focus.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bffa95a03090dfd8f728239e295875bbef935f68cb4468b93c3f56774abb7139
---

# Frontend ADR-0295: Modal committed refs prevent the opening render from controlling focus

## Context

Focus and scroll effects must inspect the DOM that was actually committed.

## Decision

Mirror committed children/trigger/root into refs before any effect and keep title as the separate focusable exception.

## Consequences

Escape and initial focus operate on mounted elements, including empty-title dialogs.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/modal.tsx:68`, `src/components/ui/modal.tsx:69`, `src/components/ui/modal.tsx:74`, `src/components/ui/modal.tsx:75`, `src/components/ui/modal.tsx:76`, `src/components/ui/modal.tsx:77`

```text
// latest-ref pattern — effect stays bound to `open` only, so re-renders
// while open don't re-run focus/scroll-lock setup
// The refs are refreshed after commit, not during render: a render can be
// discarded, and a ref written during one would keep that discarded
// render's value. Declared before the open effect so the write lands
// before it reads the refs.
```
