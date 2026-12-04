---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0090-closed-loop-responsive-and-svg-geometry-rules.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 44696ce7cb6f920131e2a060cf1f952a6307c8169ee0262ef47cfec25da68f15
---

# Frontend ADR-0090: Closed-loop responsive and SVG geometry rules

## Context

The figure must fit the right column, disappear on mobile, expose script-driven SVG colors, and size tickets to font metrics.

## Decision

Do not set display:flex in late CSS, tie width to the 52% column with a max fallback, use custom properties for SVG stroke/filter, and size ticket rectangles in CSS rather than setAttribute.

## Consequences

Tailwind hidden stays authoritative on mobile, script colors are not overridden, and font changes do not overflow tickets.

See [archived source comments](archive/source-comments/0090-closed-loop-responsive-and-svg-geometry-rules.md).
