---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0121-theme-initialization-and-cross-tab-synchronization.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f856fd7c16f02089ae20bb84bcff566d8b7bfabfd12c764ee1032ddf063a52a8
---

# Frontend ADR-0121: Theme initialization and cross-tab synchronization

## Context

An early script applies the theme before React, while users can change system preferences and theme settings in other tabs.

## Decision

Reconcile React state with the DOM on mount, follow system changes only in system mode, support modern and legacy media-query listeners, and synchronize valid theme changes across tabs.

## Consequences

The initial theme does not flash back to a default, system preference remains live, and unavailable storage degrades to the system theme.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/theme.ts:46`

```text
// sync on mount (early script already applied, but ensure state matches DOM)
```
