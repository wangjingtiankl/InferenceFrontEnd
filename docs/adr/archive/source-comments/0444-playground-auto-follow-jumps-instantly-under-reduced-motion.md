---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0444-playground-auto-follow-jumps-instantly-under-reduced-motion.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 65e8363579f07d4bbe74979b5a6cebc75422aa745fe46c1841e2748b3dc23af4
---

# Frontend ADR-0444: Playground auto-follow jumps instantly under reduced motion

## Context

useAutoFollow keeps streamed output pinned to the latest content.

## Decision

Use instant scrolling when reduced motion is requested; keep user-controlled interruption behavior otherwise.

## Consequences

Streaming remains accessible without animated scrolling or fighting reduced-motion preferences.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/useAutoFollow.ts:27`, `src/pages/playground/useAutoFollow.ts:28`

```text
// streaming updates fire rapidly — use instant scroll to avoid queuing smooth animations
// respects prefers-reduced-motion by always using instant (no motion)
```
