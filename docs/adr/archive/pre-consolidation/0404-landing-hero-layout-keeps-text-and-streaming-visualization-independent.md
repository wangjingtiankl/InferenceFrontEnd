---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0404-landing-hero-layout-keeps-text-and-streaming-visualization-independent.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0803343800e278826703a6f65260f49ed0211de3f5a9274618b3e19529e972c7
---

# Frontend ADR-0404: Landing hero layout keeps text and streaming visualization independent

## Context

hero.tsx positions the copy column beside the inference-stream visual.

## Decision

Use a stable two-column layout with the visual as a supporting layer, and let text reflow independently on narrow screens.

## Consequences

Long translations and stream updates do not shift the primary message or overlap controls.

See [archived source comments](archive/source-comments/0404-landing-hero-layout-keeps-text-and-streaming-visualization-independent.md).
