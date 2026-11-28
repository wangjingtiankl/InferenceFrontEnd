---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0298: Toast delay is bounded by dismissal progress

## Context

A toast can be dismissed while its delayed close timer is still pending.

## Decision

Keep delayed-close state in the reducer, and start its timer from the current close progress when a new toast arrives.

## Consequences

Automatic dismissal remains smooth without resetting or orphaning timers.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/ui/toast.tsx:101`

```text
// auto-focus close button for screen reader? no, keep polite.
```
