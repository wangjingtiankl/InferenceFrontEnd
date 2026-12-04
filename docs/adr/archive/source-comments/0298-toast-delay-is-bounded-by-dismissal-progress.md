---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0298-toast-delay-is-bounded-by-dismissal-progress.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9131eb85018c123e6536cd92a24799786174f98c974a2fb643bc00e25a0ec446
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
