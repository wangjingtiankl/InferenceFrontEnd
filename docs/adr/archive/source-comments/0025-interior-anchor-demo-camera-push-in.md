---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0025-interior-anchor-demo-camera-push-in.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 45b271ec7ffa0c5b140b9eee8be55ece90ef9e076395374034a1a05c41d57163
---

# Frontend ADR-0025: Interior-anchor demo camera push-in

## Context

Recorded footage needs a gentle push-in while keeping the frame covered.

## Decision

Scale 3-10% toward the focus, settle, return to 1x, and use interior anchors to avoid edge clamping.

## Consequences

Edge focus rectangles or curve changes can expose empty frame area and require revisiting anchors.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/src/ProductDemo.tsx:49`

```text
/**
 * The recorded console footage with a gentle per-step push-in: scale rises
 * ~3-10% toward the step's focus region over 0.5s, settles, and returns to 1
 * over the last 0.4s of the step. Zooming about any interior anchor keeps the
 * frame covered, so no edge clamping is needed.
 */
```
