---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0392-landing-closing-layout-and-reveal-share-one-alignment-grid.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ad718c481dd4065df3f53dbb75f9d077552c3e2d3a956ab455bbf457c41478fd
---

# Frontend ADR-0392: Landing closing layout and reveal share one alignment grid

## Context

closing.tsx aligns its heading, body copy, actions, and reveal transition.

## Decision

Use the shared 720px closing measure, align heading and actions consistently, and trigger reveal only when both reveal and in-view classes are present.

## Consequences

The closing block remains balanced across breakpoints and remains readable without animation.

See [archived source comments](archive/source-comments/0392-landing-closing-layout-and-reveal-share-one-alignment-grid.md).
