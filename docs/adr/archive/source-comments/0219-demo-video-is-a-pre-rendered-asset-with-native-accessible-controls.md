---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0219-demo-video-is-a-pre-rendered-asset-with-native-accessible-controls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f3cd6642643441a135589e742068c4f8bbf90a124a2636304a54cd57fc900142
---

# Frontend ADR-0219: Demo video is a pre-rendered asset with native accessible controls

## Context

The landing page opens a product walkthrough without shipping a video-rendering runtime.

## Decision

Serve public/media/demo.<lang>.mp4 directly, rely on ui/Modal for focus and dismissal, disable autoplay, and use native controls because the recording has no subtitle track.

## Consequences

The public bundle carries no Remotion runtime, playback starts only on request, and dialog behavior stays consistent.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/DemoVideoModal.tsx:7`, `src/components/DemoVideoModal.tsx:45`

```text
/**
 * Accessible video dialog for the landing page's "watch demo" action.
 * Plays the pre-rendered product walkthrough (public/media/demo.<lang>.mp4)
 * produced by demo/ — never any Remotion runtime: the video is a plain file.
 *
 * A11y (via ui/Modal): role=dialog + aria-modal, focus moves to the close
 * button on open and is trapped inside while open, Esc / backdrop click /
 * close button all close, focus returns to the trigger on close.
 * Video never autoplays (preload=none).
 */
/* 无音轨的产品录屏 — 无字幕轨可配，controls 由浏览器提供 */
```
