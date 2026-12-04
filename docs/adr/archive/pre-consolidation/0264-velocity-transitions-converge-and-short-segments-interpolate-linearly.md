---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0264-velocity-transitions-converge-and-short-segments-interpolate-linearly.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 95492248d69a43b5c2cc79e3c6e234b3f1cc89a56d57b6914bc493037fc6933a
---

# Frontend ADR-0264: Velocity transitions converge and short segments interpolate linearly

## Context

The speed profile is piecewise, but discontinuities would appear as visible jumps.

## Decision

Make both sides of each boundary equal the midpoint speed; interpolate linearly where transition windows overlap on short segments.

## Consequences

The package does not visibly accelerate or decelerate in discrete steps.

See [archived source comments](archive/source-comments/0264-velocity-transitions-converge-and-short-segments-interpolate-linearly.md).
