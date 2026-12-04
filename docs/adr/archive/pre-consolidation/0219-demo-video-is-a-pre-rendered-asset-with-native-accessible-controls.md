---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0219-demo-video-is-a-pre-rendered-asset-with-native-accessible-controls.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d6ecf1fa961227f9ba33669ee613268ad56937ebd19f9c76fb964d2664e162ca
---

# Frontend ADR-0219: Demo video is a pre-rendered asset with native accessible controls

## Context

The landing page opens a product walkthrough without shipping a video-rendering runtime.

## Decision

Serve public/media/demo.<lang>.mp4 directly, rely on ui/Modal for focus and dismissal, disable autoplay, and use native controls because the recording has no subtitle track.

## Consequences

The public bundle carries no Remotion runtime, playback starts only on request, and dialog behavior stays consistent.

See [archived source comments](archive/source-comments/0219-demo-video-is-a-pre-rendered-asset-with-native-accessible-controls.md).
