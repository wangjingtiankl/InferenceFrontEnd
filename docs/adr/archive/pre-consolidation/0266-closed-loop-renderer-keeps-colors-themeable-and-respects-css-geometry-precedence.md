---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0266-closed-loop-renderer-keeps-colors-themeable-and-respects-css-geometry-precedence.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8e63f50dbc89e5373f84078e1a8776a1504c3e7e1a89612021db88266410cadf
---

# Frontend ADR-0266: Closed-loop renderer keeps colors themeable and respects CSS geometry precedence

## Context

The renderer updates SVG attributes and styles every frame under class-driven themes.

## Decision

Keep colors as var/color-mix expressions and use custom properties for gate geometry because CSS geometry overrides presentation attributes.

## Consequences

Theme changes remain live and script updates are not hidden by the stylesheet.

See [archived source comments](archive/source-comments/0266-closed-loop-renderer-keeps-colors-themeable-and-respects-css-geometry-precedence.md).
