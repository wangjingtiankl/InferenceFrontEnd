---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0250-closed-loop-engine-has-one-timeline-for-live-and-reduced-rendering.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 36ca4974aa23166c26bb38c66c6fce185637fb39466410da77f59cbec8e53567
---

# Frontend ADR-0250: Closed-loop engine has one timeline for live and reduced rendering

## Context

The animation maps seconds to arc length through a sampled speed profile and must freeze on the same curve.

## Decision

Keep one timeline and express colors as CSS-variable references for class-driven theme changes.

## Consequences

Live playback and static reduced-motion frames cannot disagree, and themes remain CSS-owned.

See [archived source comments](archive/source-comments/0250-closed-loop-engine-has-one-timeline-for-live-and-reduced-rendering.md).
