---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0265-time-and-arc-length-inversion-share-one-sampled-curve.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: aba28856fa26ec40e964f768f04a7d78da72dcbffc5e9fd4495a5fc8015e19fa
---

# Frontend ADR-0265: Time and arc-length inversion share one sampled curve

## Context

Live rendering maps time to distance while reduced rendering starts from a chosen distance.

## Decision

Use the same lookup table for both directions and keep inversion on the same timeline.

## Consequences

Static and animated frames land at identical positions and phases.

See [archived source comments](archive/source-comments/0265-time-and-arc-length-inversion-share-one-sampled-curve.md).
