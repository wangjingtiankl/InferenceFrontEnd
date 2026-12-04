---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0213-shockwave-ring-coordinates-are-runtime-derived.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5830ceea536cea0c0d57574642e41854df52db0b7f4c28a6b52ac40d4885c8b5
---

# Frontend ADR-0213: Shockwave ring coordinates are runtime-derived

## Context

The SVG needs static first-frame attributes even though ring centers are calculated by the engine.

## Decision

Treat JSX cx/cy values as placeholders; the renderer positions each ring at the package entry point of its segment.

## Consequences

First-frame markup remains valid while playback follows actual path geometry.

See [archived source comments](archive/source-comments/0213-shockwave-ring-coordinates-are-runtime-derived.md).
