---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0018: Dark recording theme for terminal readability

## Context

The Playground terminal needs a dark surface and the landing aesthetic is dark.

## Decision

Launch the recording browser with colorScheme dark.

## Consequences

Theme changes must recheck recorded terminal contrast rather than relying on browser defaults.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/scripts/record.mjs:159`, `demo/scripts/record.mjs:160`, `demo/scripts/record.mjs:161`

```text
// Dark console: the Playground's dark terminal pre is unreadable with the
// light theme's ink-on-terminal contrast, and dark matches the landing
// page's blueprint aesthetic in the final cut.
```
