---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0016-demo-recording-viewport-and-wall-clock-timebase.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c265e06873dec07c4082756cfb927ab03e19eb21728f98a67f68cbf310ffdb0f
---

# Frontend ADR-0016: Demo recording viewport and wall-clock timebase

## Context

Subtitles and focus cues address recorded frames by wall time, and Playwright video uses CSS-pixel dimensions rather than device-scale supersampling.

## Decision

Record 1920x1080 at 1:1, anchor t0 to context creation, idle one second, and map frames to t0 + frame/fps; trimming keeps the same offset.

## Consequences

Viewport, timing, frame-rate, or trim changes require coordinated recorder, schema, and composition updates.

See [archived source comments](archive/source-comments/0016-demo-recording-viewport-and-wall-clock-timebase.md).
