---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0020-playwright-keepalive-preserves-media-time.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6b08e40860ede1daea399cdfdcc2010a3d803444dd3ebe3fbba64442726cad26
---

# Frontend ADR-0020: Playwright keepalive preserves media time

## Context

Screencasting emits frames on repaint, so quiet stretches compress media time and break subtitle sync.

## Decision

Inject a near-invisible 4px animated dot to keep the compositor producing frames.

## Consequences

Removing it or changing capture backends requires revalidating media duration against wall time.

See [archived source comments](archive/source-comments/0020-playwright-keepalive-preserves-media-time.md).
