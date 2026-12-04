---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0025-interior-anchor-demo-camera-push-in.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7db33a67c9a749e035f0809760ff52fbf719ed0c23c229782029d969b09f0c75
---

# Frontend ADR-0025: Interior-anchor demo camera push-in

## Context

Recorded footage needs a gentle push-in while keeping the frame covered.

## Decision

Scale 3-10% toward the focus, settle, return to 1x, and use interior anchors to avoid edge clamping.

## Consequences

Edge focus rectangles or curve changes can expose empty frame area and require revisiting anchors.

See [archived source comments](archive/source-comments/0025-interior-anchor-demo-camera-push-in.md).
