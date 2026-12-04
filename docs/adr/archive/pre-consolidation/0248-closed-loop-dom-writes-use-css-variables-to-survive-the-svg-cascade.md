---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0248-closed-loop-dom-writes-use-css-variables-to-survive-the-svg-cascade.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 60d3d61600e4009fdaab23ee37ea9f4ebb5329fed604d43e5fdbad3a9ce33eee
---

# Frontend ADR-0248: Closed-loop DOM writes use CSS variables to survive the SVG cascade

## Context

Landing themes are class-driven and CSS rules override SVG presentation attributes.

## Decision

Write dynamic styles through inline custom properties, keep color mixing as expressions, and use inline styles only where they must outrank CSS.

## Consequences

Theme changes are resolved by CSS without cached RGB drift, and script values are not silently overridden.

See [archived source comments](archive/source-comments/0248-closed-loop-dom-writes-use-css-variables-to-survive-the-svg-cascade.md).
