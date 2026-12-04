---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0263-phase-and-window-math-wrap-across-the-loop-seam.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 10f1681a2883f0984f6e1429290d5a8441de06b5c3bbe6d84470ec5a9c55a9bf
---

# Frontend ADR-0263: Phase and window math wrap across the loop seam

## Context

Deployment straddles the seam, and phase values must retain the previous result until their next start.

## Decision

Use wraparound arithmetic for phaseT and winBox rather than ordinary bounded division.

## Consequences

Cards and events remain continuous instead of resetting at zero.

See [archived source comments](archive/source-comments/0263-phase-and-window-math-wrap-across-the-loop-seam.md).
