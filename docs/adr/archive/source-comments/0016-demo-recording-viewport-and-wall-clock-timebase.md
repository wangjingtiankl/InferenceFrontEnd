---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0016-demo-recording-viewport-and-wall-clock-timebase.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8c4466ac91b23070408a20cdd308c5e31b0e67a823026ef4477150f38195c7e6
---

# Frontend ADR-0016: Demo recording viewport and wall-clock timebase

## Context

Subtitles and focus cues address recorded frames by wall time, and Playwright video uses CSS-pixel dimensions rather than device-scale supersampling.

## Decision

Record 1920x1080 at 1:1, anchor t0 to context creation, idle one second, and map frames to t0 + frame/fps; trimming keeps the same offset.

## Consequences

Viewport, timing, frame-rate, or trim changes require coordinated recorder, schema, and composition updates.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/scripts/record.mjs:21`, `demo/scripts/record.mjs:22`, `demo/scripts/record.mjs:36`, `demo/scripts/record.mjs:37`, `demo/scripts/record.mjs:38`, `demo/scripts/record.mjs:39`, `demo/scripts/record.mjs:189`

```text
// The script idles 1s after context creation before navigating, so video time
// maps 1:1 to (Date.now() - t0): footage frame f == t0 + f/fps seconds.
// Record at the OUTPUT resolution, 1:1. Playwright video frames carry CSS-pixel
// resolution only (deviceScaleFactor does not supersample them; a videoSize
// larger than the viewport pads instead of scales), so 1920x1080 is the sharpest
// source a 1080p master can get.
// spec: video starts at context creation; idle 1s so t0 alignment is trivial
```

### `demo/src/ProductDemo.tsx:58`

```text
// Footage-local frame -> wall-clock ms of the recording (head is trimmed).
```

### `demo/src/schema.ts:3`

```text
// Output master is 1080p @30fps; the source recording is captured 1:1 at this size.
```
