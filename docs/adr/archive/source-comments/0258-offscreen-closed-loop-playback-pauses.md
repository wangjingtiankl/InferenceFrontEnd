---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0258-offscreen-closed-loop-playback-pauses.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8acdc27aee876063c2eecfe1581db4d86267c14565b09d707c380a55a115b5a5
---

# Frontend ADR-0258: Offscreen closed-loop playback pauses

## Context

The landing page is long and the hero is not always visible.

## Decision

Use IntersectionObserver to stop the animation loop while the figure is offscreen.

## Consequences

An invisible illustration does not continue consuming CPU.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/closedLoop/engine.ts:345`

```text
/* 滚出视口停摆 —— 控制台页面很长，图不在眼前时不该继续烧 CPU */
```
