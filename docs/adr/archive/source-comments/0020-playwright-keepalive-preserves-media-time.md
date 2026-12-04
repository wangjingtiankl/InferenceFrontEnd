---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0020-playwright-keepalive-preserves-media-time.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d345d3403c81c4323f7f648c2e857099886cd2f36cb2df8d86773108bbe6cbf0
---

# Frontend ADR-0020: Playwright keepalive preserves media time

## Context

Screencasting emits frames on repaint, so quiet stretches compress media time and break subtitle sync.

## Decision

Inject a near-invisible 4px animated dot to keep the compositor producing frames.

## Consequences

Removing it or changing capture backends requires revalidating media duration against wall time.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/scripts/record.mjs:167`, `demo/scripts/record.mjs:168`, `demo/scripts/record.mjs:169`, `demo/scripts/record.mjs:170`

```text
// Playwright's screencast only emits frames on repaint, so quiet stretches
// compress the video timeline (observed 72.5s wall -> 63s media). A 4px dot
// animating between two near-invisible opacities keeps the compositor
// producing frames, which keeps video time == wall time for subtitle sync.
```
