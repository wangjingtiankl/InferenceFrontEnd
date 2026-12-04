---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0258-offscreen-closed-loop-playback-pauses.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 65e16e9aa4644431647f67eb5c7d85ae711f0b2e112c93e3d4161b99b623aa56
---

# Frontend ADR-0258: Offscreen closed-loop playback pauses

## Context

The landing page is long and the hero is not always visible.

## Decision

Use IntersectionObserver to stop the animation loop while the figure is offscreen.

## Consequences

An invisible illustration does not continue consuming CPU.

See [archived source comments](archive/source-comments/0258-offscreen-closed-loop-playback-pauses.md).
