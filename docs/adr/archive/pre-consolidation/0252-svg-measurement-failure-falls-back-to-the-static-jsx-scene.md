---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0252-svg-measurement-failure-falls-back-to-the-static-jsx-scene.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 84ec7a9eaca4e9343558bea03a2586b93dba7356b6128cc67d470bace6e814e3
---

# Frontend ADR-0252: SVG measurement failure falls back to the static JSX scene

## Context

jsdom and similar environments may not implement getTotalLength.

## Decision

Return an empty engine handle when path measurement is unavailable and leave static SVG intact.

## Consequences

The component remains renderable without inventing geometry.

See [archived source comments](archive/source-comments/0252-svg-measurement-failure-falls-back-to-the-static-jsx-scene.md).
